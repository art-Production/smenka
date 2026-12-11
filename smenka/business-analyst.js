import { Story } from 'inkjs'
import storyData from './business-analyst.ink'

// Replay the saved choice indices so browser history and earlier results keep working.
export function businessFrame(index, answers) {
  const story = new Story(storyData)
  let previousOutcome
  for (let step = 0; step <= index; step++) {
    const opening = story.Continue().trim()
    const dialogue = story.Continue().trim()
    const choices = story.currentChoices.map(choice => choice.text)
    if (step === index) {
      const selected = answers[index]
      if (!Number.isInteger(selected) || selected < 0 || selected >= choices.length) {
        return { opening, dialogue, choices, previousOutcome }
      }
      story.ChooseChoiceIndex(selected)
      const outcome = story.Continue().trim()
      return { opening, dialogue, choices, previousOutcome, outcome, hasNext: story.canContinue }
    }
    story.ChooseChoiceIndex(answers[step])
    previousOutcome = story.Continue().trim()
  }
}
