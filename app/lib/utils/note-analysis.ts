// Gemini's plain-text answer to "Analyse" (`app/apis/ai/note.ts`). While it
// runs code to calculate, it may write remarks between runs, so only what
// follows its last "ANALYSIS:" line is the answer.
export const parseAnalysis = (answer: string) => {
  const analysis = answer
    .split(/^[*#\s]*ANALYSIS:[* \t]*/m)
    .slice(1)
    .at(-1)
  // Without the mark, a remark could pass for the answer.
  if (analysis === undefined) return ''
  return analysis
    .replace(/\n```\s*$/, (fence, index: number, text: string) =>
      // A fence around the whole answer, not one that closes a code block.
      (text.slice(0, index).match(/^```/gm)?.length ?? 0) % 2 === 0
        ? ''
        : fence,
    )
    .trim()
}
