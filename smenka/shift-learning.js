export const businessTasks = [
  {
    id: 'repair-request-discovery',
    title: 'Выяснить, почему заявки на ремонт остаются без ответа',
    choice: 1,
    skillId: 'requirements-elicitation',
    skill: 'выяснять требования на конкретных примерах',
  },
  {
    id: 'repair-request-process',
    title: 'Описать текущий процесс приёма заявок и ответственность участников',
    choice: 0,
    skillId: 'process-mapping',
    skill: 'описывать этапы процесса и роли участников',
  },
  {
    id: 'repair-request-metrics',
    title: 'Проверить эффект изменения по доле заявок без ответа и времени до принятия',
    choice: 2,
    skillId: 'change-evaluation',
    skill: 'оценивать результат изменений по данным',
  },
]

export function businessLearning(answers, links) {
  const descriptions = {}
  businessTasks.forEach(({ id, choice, skill }, index) => {
    if (answers[index] !== choice) return
    for (const { taskId, program, discipline } of links) {
      if (taskId !== id) continue
      const description = `«${discipline}» — пригодится, чтобы ${skill}.`
      const programDescriptions = descriptions[program] ??= new Set()
      programDescriptions.add(description)
    }
  })
  return Object.fromEntries(Object.entries(descriptions).map(([program, entries]) => [program, [...entries].join(' ')]))
}
