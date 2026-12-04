// Narration with the device's own French voice. Only voices installed on the device are used
// (`localService`): online voices would send the plaque text to a third party.

export function frenchVoice (): SpeechSynthesisVoice | null
{
    if (typeof speechSynthesis === 'undefined') return null;
    const voices = speechSynthesis.getVoices().filter((v) => v.localService && v.lang.toLowerCase().startsWith('fr'));
    return voices.find((v) => v.lang.toLowerCase() === 'fr-fr') ?? voices[0] ?? null;
}

export function canSpeak (): boolean
{
    return frenchVoice() !== null;
}

/** Read the lines one after another; `onEnd` runs when the last one ends or reading stops. */
export function speak (lines: readonly string[], onEnd: () => void): void
{
    const voice = frenchVoice();
    if (!voice) { onEnd(); return; }
    speechSynthesis.cancel();
    lines.forEach((line, i) => {
        const u = new SpeechSynthesisUtterance(line);
        u.voice = voice;
        u.lang = voice.lang;
        u.rate = 0.95;
        if (i === lines.length - 1) { u.onend = onEnd; u.onerror = onEnd; }
        speechSynthesis.speak(u);
    });
}

export function stopSpeaking (): void
{
    if (typeof speechSynthesis !== 'undefined') speechSynthesis.cancel();
}
