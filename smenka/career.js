// Local activities inspired by the six O*NET interest scales.
const themes = [
  ['Практические задачи', ['Собрать устройство по схеме', 'Настроить датчик', 'Испытать макет', 'Найти, почему механизм остановился', 'Работать с инструментами в мастерской'], ['engineer', 'construction']],
  ['Исследование и анализ', ['Найти закономерность в таблице', 'Выяснить причину сбоя программы', 'Сравнить результаты экспериментов', 'Проверить предположение на данных', 'Разобраться, как связаны две системы'], ['systemsAnalyst', 'businessAnalyst', 'chemist']],
  ['Творчество', ['Придумать внешний вид приложения', 'Сделать иллюстрацию к истории', 'Предложить несколько вариантов макета', 'Снять и смонтировать ролик', 'Придумать необычный способ показать результаты'], ['construction', 'software']],
  ['Работа с людьми', ['Объяснить однокласснику сложную тему', 'Узнать у людей, что мешает им в работе', 'Помочь новичку освоиться в команде', 'Организовать обсуждение идей', 'Объяснить пользователям новые возможности сервиса'], ['businessAnalyst', 'projectManager']],
  ['Организация и инициативность', ['Предложить команде новый проект', 'Договориться о сроках с участниками', 'Убедить команду попробовать свою идею', 'Выбрать, что сделать в проекте первым', 'Представить результаты заказчику'], ['projectManager', 'businessAnalyst']],
  ['Порядок и точность', ['Проверить записи на ошибки', 'Разложить данные по категориям', 'Вести журнал изменений', 'Составить перечень правил для программы', 'Подготовить пошаговую инструкцию'], ['systemsAnalyst', 'businessAnalyst']],
]

export const interestQuestions = themes[0][1].flatMap((_, index) =>
  themes.map(([, activities], scale) => ({ title: activities[index], scale })))

const projectQuestion = 3
const projectFollowUp = 4
const projectPaths = {
  people: 'Расспросить участников школьного проекта и сравнить, чего они ждут',
  data: 'Сверить список задач школьного проекта с таблицей сроков и найти расхождения',
}

interestQuestions[projectQuestion] = {
  ...interestQuestions[projectQuestion],
  title: 'Выяснить, чего участники ждут от школьного проекта',
}

export function quizQuestion(index, answers) {
  const question = interestQuestions[index]
  if (index !== projectFollowUp) return question
  const path = answers[projectQuestion] >= 5 ? 'people' : 'data'
  return { ...question, title: projectPaths[path] }
}

export function businessAnalysisInterest(answers) {
  return answers[projectQuestion] >= 5 && answers[projectFollowUp] >= 5
}

const headlines = ['Тебе нравится разбираться, как всё работает', 'Тебе нравится работать с цифрами и искать закономерности', 'Тебе нравится придумывать и создавать', 'Тебе нравится работать с людьми', 'Тебе нравится организовывать работу команды', 'Тебе нравится наводить порядок в данных']
const interpretations = [
  'Тебя привлекают задачи, в которых можно собрать устройство, испытать его и увидеть результат. Попробуй роль, где нужно замечать, как оборудование ведёт себя в работе.',
  'Тебе интересно сравнивать данные, проверять гипотезы и выяснять причины сбоев. Эти задачи встречаются в работе аналитиков и исследователей.',
  'Тебе интересно придумывать несколько решений одной задачи и воплощать идеи в макете, интерфейсе или другом проекте.',
  'Тебе нравятся задачи, где нужно выслушать человека, понять его потребности и понятно объяснить решение.',
  'Тебе интересны задачи, где нужно решить, с чего начать, договориться о сроках и помочь команде довести дело до результата.',
  'Тебе нравятся задачи, в которых нужно находить неточности, упорядочивать информацию и превращать договорённости в ясные правила.',
]

export function scoreInterests(answers) {
  const scores = themes.map(() => 0)
  interestQuestions.forEach(({ scale }, index) => { scores[scale] += answers[index] - 1 })
  return scores
}

export function matchInterests(scores, businessAnalysis = false) {
  const ranked = themes.map(([title, , careers], index) => ({ title, headline: headlines[index], interpretation: interpretations[index], careers, score: scores[index] }))
    .sort((a, b) => b.score - a.score)
  const highest = ranked.filter(theme => theme.score === ranked[0].score)
  const weights = new Map()
  for (const [rank, theme] of ranked.entries()) {
    theme.careers.forEach((id, index) => {
      const score = theme.score * 3 - index * 2 - rank * 0.1
      weights.set(id, Math.max(weights.get(id) ?? -Infinity, score))
    })
  }
  if (businessAnalysis && highest.length !== ranked.length) {
    weights.set('businessAnalyst', weights.get('businessAnalyst') + 4)
  }
  const ordered = [...weights].sort((a, b) => b[1] - a[1]).map(([id]) => id)
  return { ranked, careers: ordered.slice(0, 3), ordered, tied: highest.length === ranked.length }
}
