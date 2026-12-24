let context: AudioContext | undefined;

/** Ses dosyası indirmeden iki notalık kısa uyarı çalar. */
export function playChime() {
  try {
    context ??= new AudioContext();
    void context.resume();
    [659.25, 880].forEach((frequency, index) => {
      const at = context!.currentTime + index * 0.18;
      const oscillator = context!.createOscillator();
      const gain = context!.createGain();
      oscillator.frequency.value = frequency;
      gain.gain.setValueAtTime(0.0001, at);
      gain.gain.exponentialRampToValueAtTime(0.25, at + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.9);
      oscillator.connect(gain).connect(context!.destination);
      oscillator.start(at);
      oscillator.stop(at + 1);
    });
  } catch {
    // Ses desteklenmiyorsa bildirim ve ekran yazısı yeterlidir.
  }
}

/** Tarayıcılar sesi ancak bir dokunuştan sonra açar; sayaç başlarken çağrılır. */
export function unlockAudio() {
  try {
    context ??= new AudioContext();
    void context.resume();
  } catch {
    // Ses isteğe bağlıdır.
  }
}
