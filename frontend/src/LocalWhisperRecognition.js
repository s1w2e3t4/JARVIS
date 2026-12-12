// Adapter for the existing wake/sleep, TTS and command routing hook.
// Never sends microphone content to Ollama; only a transcript reaches onresult.
export default class LocalWhisperRecognition {
  constructor() {
    this.controller = null;
    this.onresult = null;
    this.onerror = null;
    this.onend = null;
  }
  start() {
    if (this.controller) return;
    const controller = new AbortController();
    this.controller = controller;
    void this.listen(controller);
  }
  async listen(controller) {
    try {
      const response = await fetch('/api/account/voice/next', {
        method: 'POST', credentials: 'same-origin',
        headers: {'X-Jarvis-Account': '1'}, signal: controller.signal
      });
      const data = await response.json();
      if (this.controller !== controller) return;
      if (!response.ok) {
        this.onerror?.({error: 'service-not-allowed', message: typeof data.detail === 'string' ? data.detail : `Local Whisper HTTP ${response.status}`});
        return;
      }
      // A previous cancelled capture may be releasing its microphone.
      if (data.busy) return;
      if (typeof data.text === 'string' && data.text.trim()) {
        const result = [{transcript: data.text.trim(), confidence: 0}];
        result.isFinal = true;
        await this.onresult?.({results: [result], resultIndex: 0});
      }
    } catch (error) {
      if (this.controller === controller && error.name !== 'AbortError') {
        this.onerror?.({error: 'network', message: 'Local Whisper request failed. Check backend.'});
      }
    } finally {
      if (this.controller === controller) {
        this.controller = null;
        this.onend?.();
      }
    }
  }
  abort() {
    const controller = this.controller;
    if (!controller) return;
    this.controller = null;
    controller.abort();
    this.onend?.();
  }
}
