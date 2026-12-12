"""Opt-in local WASAPI transcription. Audio is bounded, in memory only.
Not a public microphone service. No execution of assistant commands here.
"""
import asyncio
import logging
import os
import queue
import threading
import time
from collections import deque

from fastapi import APIRouter, Depends, HTTPException, Request
from backend.accounts import database, get_session_user, require_account_header
from backend.folder_access import owner_only
from backend.permissions import require_allowed

router = APIRouter(prefix='/api/account', dependencies=[Depends(require_account_header)])
_log = logging.getLogger(__name__)
_lock = threading.Lock()
_model = None
HOTWORDS = ('JARVIS, DevOps, Docker, Kubernetes, dependency isolation, Python, '
            'Linux, GitHub, Jenkins, append, text file, markdown, txt')


RATE = 16000
PRE = 25
END = 37
MAX = 500

def rms(block):
    import numpy as np
    return float(np.sqrt(np.mean(np.square(block, dtype=np.float64))))


def to_whisper_rate(audio, source_rate):
    """Anti-alias filter then decimate native 48 kHz mono to 16 kHz."""
    import numpy as np
    audio = np.asarray(audio, dtype=np.float32)
    if source_rate == RATE:
        return audio
    if source_rate != 48000:
        raise ValueError('This diagnostic supports 48000 or 16000 Hz input.')
    # 127-tap windowed-sinc low-pass, 7.2 kHz cutoff.
    n = np.arange(127, dtype=np.float64) - 63
    cutoff = 7200 / source_rate
    kernel = 2 * cutoff * np.sinc(2 * cutoff * n) * np.hamming(127)
    kernel /= kernel.sum()
    filtered = np.convolve(np.pad(audio, (63, 63)), kernel, mode='valid')
    return filtered[::3].astype(np.float32)


class Capture:
    def __init__(self, threshold):
        self.threshold = threshold
        self.pre = deque(maxlen=PRE)
        self.frames = []
        self.started = False
        self.loud = 0
        self.quiet = 0
        self.voiced_blocks = 0

    def feed(self, block):
        level = rms(block)
        if not self.started:
            self.pre.append(block)
            self.loud = self.loud + 1 if level >= self.threshold else 0
            if self.loud >= 2:
                self.started = True
                self.frames = list(self.pre)
                self.voiced_blocks = self.loud
            return False
        self.frames.append(block)
        if level >= self.threshold * 0.65:
            self.quiet = 0
            self.voiced_blocks += 1
        else:
            self.quiet += 1
        return self.quiet >= END or len(self.frames) >= MAX

    def audio(self):
        import numpy as np
        if not self.started or self.voiced_blocks < 4:
            return None
        return np.concatenate(self.frames).astype(np.float32, copy=False)



def _authorize(request, connection):
    if os.environ.get('JARVIS_LOCAL_VOICE') != '1':
        raise HTTPException(403, 'Local Whisper is not enabled on this server.')
    user = get_session_user(request, connection)
    if not user:
        raise HTTPException(401, 'Please sign in first.')
    owner_only(request, user)
    require_allowed(connection, user[0], 'microphone')
    return user


def _voice_debug(message):
    if os.environ.get('JARVIS_VOICE_DEBUG') == '1':
        print('[voice-debug] ' + message, flush=True)


def _transcribe_one(stop, name):
    global _model
    if not _lock.acquire(blocking=False):
        return {'busy': True, 'text': ''}
    try:
        import numpy as np
        import sounddevice as sd
        from faster_whisper import WhisperModel
        if stop.is_set():
            return {'text': ''}
        device_id = int(os.environ.get('JARVIS_VOICE_DEVICE', '9'))
        threshold = float(os.environ.get('JARVIS_VOICE_THRESHOLD', '0.035'))
        if not 0.001 <= threshold <= 0.1:
            raise ValueError('JARVIS_VOICE_THRESHOLD must be 0.001 to 0.1')
        info = sd.query_devices(device_id, 'input')
        if 'wasapi' not in sd.query_hostapis(info['hostapi'])['name'].lower():
            raise ValueError('Selected input is not WASAPI; check sounddevice device IDs.')
        rate = int(info['default_samplerate'])
        channels = min(2, int(info['max_input_channels']))
        if rate not in (48000, 16000) or channels < 1:
            raise ValueError('Unsupported WASAPI input format.')
        sd.check_input_settings(device=device_id, channels=channels, dtype='float32', samplerate=rate)
        if _model is None:
            _voice_debug('Loading local Whisper model')
            _model = WhisperModel('base.en', device='cpu', compute_type='int8', local_files_only=True)
        if stop.is_set():
            return {'text': ''}
        blocks = queue.Queue(maxsize=128)
        overflow = threading.Event()

        def callback(indata, frames, timing, status):
            if stop.is_set():
                return
            if status.input_overflow:
                overflow.set()
            try:
                blocks.put_nowait(indata[:, 0].copy())
            except queue.Full:
                overflow.set()

        capture = Capture(threshold)
        start = time.monotonic()
        audio = None
        peak = 0.0
        count = 0
        # No microphone is held open during inference or assistant speech.
        with sd.InputStream(device=device_id, samplerate=rate, channels=channels,
                            dtype='float32', blocksize=rate*30//1000, callback=callback):
            _voice_debug(f'LISTENING device={device_id} rate={rate} channels={channels} threshold={threshold:.5f}')
            while not stop.is_set():
                # Limit idle listening to 8 seconds, and any request to 20 seconds.
                elapsed = time.monotonic() - start
                if elapsed >= 20 or (elapsed >= 8 and not capture.started):
                    break
                if overflow.is_set():
                    raise RuntimeError('Microphone input overflow; retry.')
                try:
                    block = blocks.get(timeout=.15)
                except queue.Empty:
                    continue
                count += 1
                peak = max(peak, rms(block))
                was_started = capture.started
                finished = capture.feed(block)
                if capture.started and not was_started:
                    _voice_debug('Speech detected')
                if finished:
                    audio = capture.audio()
                    break
        _voice_debug(f'Capture ended: blocks={count} peak_rms={peak:.5f} speech_started={capture.started} voiced_blocks={capture.voiced_blocks} cancelled={stop.is_set()} audio_seconds={len(audio)/rate if audio is not None else 0:.2f}')
        # Do not transcribe an unfinished or cancelled capture.
        if stop.is_set() or audio is None:
            return {'text': ''}
        audio = to_whisper_rate(audio, rate)
        segments, _ = _model.transcribe(audio, language='en', beam_size=5, temperature=0.0,
            vad_filter=True, vad_parameters={'min_silence_duration_ms': 500},
            condition_on_previous_text=False, hotwords=f'{name}, {HOTWORDS}')
        text = ' '.join(s.text.strip() for s in segments).strip()
        _voice_debug(f'Transcription characters={len(text)} cancelled={stop.is_set()}')
        return {'text': text[:2000] if not stop.is_set() else ''}
    finally:
        _lock.release()


@router.post('/voice/next')
async def next_voice(request: Request, connection=Depends(database)):
    user = _authorize(request, connection)
    stop = threading.Event()
    task = asyncio.create_task(asyncio.to_thread(_transcribe_one, stop, user[2] or 'Jarvis'))
    try:
        while not task.done():
            if await request.is_disconnected():
                return {'text': ''}
            if _authorize(request, connection) != user:
                raise HTTPException(403, 'Voice session changed.')
            await asyncio.wait({task}, timeout=.25)
        if _authorize(request, connection) != user:
            raise HTTPException(403, 'Voice session changed.')
        try:
            return task.result()
        except Exception as exc:
            _log.exception('Local Whisper capture failed')
            raise HTTPException(503, 'Local voice capture failed. Check backend terminal and WASAPI device.') from exc
    finally:
        stop.set()
        # Retrieve late exceptions if the browser disconnected during the worker.
        def consume(t):
            if not t.cancelled():
                t.exception()
        task.add_done_callback(consume)

