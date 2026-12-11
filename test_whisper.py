
import time
import sounddevice as sd
from faster_whisper import WhisperModel

SAMPLE_RATE = 16000
DURATION = 8

print("Loading Whisper model...")

model = WhisperModel(
    "base.en",
    device="cpu",
    compute_type="int8"
)

print("Speech engine ready!")

while True:
    command = input("\nPress Enter to speak or type q to quit: ")

    if command.lower() == "q":
        break

    print("Listening... Speak now!")

    audio = sd.rec(
        int(DURATION * SAMPLE_RATE),
        samplerate=SAMPLE_RATE,
        channels=1,
        dtype="float32"
    )

    sd.wait()

    print("Processing...")
    start = time.perf_counter()

    segments, info = model.transcribe(
    audio.flatten(),
    language="en",
    beam_size=5,
    temperature=0.0,
    vad_filter=True,
    vad_parameters=dict(
        min_silence_duration_ms=500
    ),
    condition_on_previous_text=False,
    hotwords=(
        "Friday, JARVIS, DevOps, Docker, "
        "Kubernetes, dependency isolation, "
        "Python, Linux, GitHub, Jenkins, "
        "append, text file, markdown, txt"
    )
)

    result = " ".join(
        segment.text.strip()
        for segment in segments
    )

    elapsed = time.perf_counter() - start

    print("\nRecognized:", result)
    print(f"Processing time: {elapsed:.2f} seconds")
