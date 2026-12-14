const teams = [
  [
    'Atlas',
    'API monitoring',
    [
      'Trace slow requests',
      'Group alerts by service',
      'Check webhook signatures',
      'Document API limits',
    ],
  ],
  [
    'Swarm HQ',
    'Agent operations',
    [
      'Review the city rollout',
      'Design the checkpoint inbox',
      'Connect T3 projects',
      'Test agent handoffs',
      'Research launch videos',
      'Write the operator guide',
    ],
  ],
  [
    'Bloom',
    'Creative workspace',
    ['Build a campaign gallery', 'Compare cover designs', 'Check contrast on mobile'],
  ],
  [
    'Forge',
    'Build infrastructure',
    [
      'Shorten build times',
      'Audit container sizes',
      'Run staging tests',
      'Monitor cache usage',
      'Write deployment notes',
    ],
  ],
  [
    'Canopy',
    'Usage analytics',
    ['Plan weekly reports', 'Review signup events', 'Chart active sessions', 'Test CSV downloads'],
  ],
  ['Orbit', 'Research lab', ['Compare search models', 'Test short prompts', 'Review query costs']],
]
const names =
  'Nova Eli Aria Leo Milo Aya Theo Quinn June Finn Ada Max Bea Alex Kai Remy Jo Zara Ezra Oli Ray Lia Ted Mia Sam'.split(
    ' ',
  )
const roles = ['Project lead', 'Designer', 'Engineer', 'QA engineer', 'Researcher', 'Writer']
export const staff = ['Claude', 'OpenAI', 'Gemini', 'NEON']
export function samples() {
  let i = 0
  return teams.map(([name, topic, tasks], k) => {
    const id = 'demo-' + k
    const agents = tasks.map((task, j) => {
      const seed = i++,
        status = [1, 4, 10, 19].includes(seed)
          ? 'Review'
          : [7, 14].includes(seed)
            ? 'Question'
            : seed % 4 === 0 && seed !== 0
              ? 'Idle'
              : 'Working'
      return {
        id: id + '-' + j,
        project: id,
        parentId: j ? id + '-0' : null,
        source: 'demo',
        department:
          k === 2 && j
            ? 'Marketing'
            : ['Leadership', 'Engineering', 'Product design'][Math.floor(j / 2)],
        name: names[seed],
        task,
        marketing: k === 2 && j > 0,
        role: k === 2 && j > 0 ? 'Marketing' : roles[j],
        seed,
        provider: staff[(seed + 1) % 4],
        status,
        progress: status === 'Review' ? 70 : status === 'Idle' ? 100 : 30 + ((seed * 9) % 50),
      }
    })
    return { id, name, agents, demo: true }
  })
}
export function exampleHistory(a) {
  const current =
    a.status === 'Question'
      ? 'Should I prioritize speed or completeness? I can test one route today or compare three approaches first.'
      : a.status === 'Review'
        ? 'First pass ready for review. ' +
          a.task +
          '.\n\n' +
          ({
            Eli: 'Grouped errors by service and collapsed duplicates. The test set went from 18 alerts to 5 groups. The raw events remain accessible in the timeline.',
            Milo: 'I would open one office at a time. Check sign-in, a thread handoff, and one approval before adding the next team. A full rollout is faster but makes errors harder to isolate.',
            Ada: 'The gallery supports six covers on desktop and two per row on mobile. Long titles wrap onto a second line.',
            Oli: 'I found two names for the same signup event. My proposal keeps signup_complete and maps older records to it.',
          }[a.name] || 'I compared two approaches and prepared a first pass.')
        : a.status === 'Idle'
          ? 'Finished the task and recorded the results.'
          : 'Working on ' + a.task.toLowerCase() + '. Checking the first pass against the project brief.'
  return {
    messages: [
      { role: 'assistant', text: current },
      { role: 'user', text: a.task },
      {
        role: 'assistant',
        text: 'Previous work · Reviewed the project brief and collected open questions for the team.',
      },
    ],
    checkpoints: [{ status: 'Brief reviewed', files: [] }],
  }
}
