/** AI Teacher Assistant: DEMO generator.
 *
 *  No AI model or external service is called. Drafts are assembled in the browser from templates,
 *  a small set of curriculum notes, and the course's APPROVED version (the same content learners see),
 *  so every draft can name the course resources it is grounded in. When an AI service is connected,
 *  replace the functions below with API calls that return the same shapes; the review flow stays the same. */
import type { BankQuestion, Course, CourseChapter, Material } from './types'
import { learnerContent } from './workflow'
import { DEFAULT_MARKS } from './marking'
import { stamp } from './dates'
import { uid } from './util'

export const AI_DEMO_NOTE = 'Demo AI: drafts are built from templates and your approved course content in this browser. No AI model or outside service is called.'

type Notes = { ideas: string[]; misconception: string; activity: string; qs: Omit<BankQuestion, 'id' | 'subject' | 'chapter' | 'level' | 'stream' | 'review' | 'pools' | 'author' | 'updatedAt' | 'tags' | 'marks'>[] }
const tf = (text: string, yes: boolean, explanation: string) => ({ type: 'TF' as const, text, options: ['True', 'False'], correct: [yes ? 0 : 1], answerText: '', explanation, difficulty: 'Easy' as const })
const mcq = (text: string, options: string[], c: number, explanation: string, difficulty: 'Easy' | 'Medium' | 'Hard' = 'Medium') => ({ type: 'MCQ' as const, text, options, correct: [c], answerText: '', explanation, difficulty })
const short = (text: string, answerText: string) => ({ type: 'Short' as const, text, options: [], correct: [], answerText, explanation: 'Award marks for each key point in the model answer.', difficulty: 'Medium' as const })

/** Curriculum notes for the chapters in the sample courses. Other chapters fall back to general templates. */
const NOTES: Record<string, Notes> = {
  'Electric Charges and Fields': {
    ideas: ['Charge is quantised (q = ne, e = 1.6 × 10⁻¹⁹ C) and conserved.', 'Coulomb’s law: F = kq₁q₂/r², with k = 9 × 10⁹ N m² C⁻².', 'Field lines start on positive charges, end on negative charges and never cross.', 'Gauss’s law: the flux through a closed surface is q(enclosed)/ε₀.'],
    misconception: 'Students often think field lines show the path a charge will follow. They show the direction of force at each point.',
    activity: 'Rub a balloon and a plastic scale, then predict and test which pairs attract or repel. Link each result to the sign of charge.',
    qs: [
      mcq('Two point charges repel each other with force F. If both charges are doubled and the distance is unchanged, the new force is', ['F', '2F', '4F', 'F/4'], 2, 'F is proportional to q₁q₂, so doubling both multiplies F by 4.'),
      tf('Electric field lines can form closed loops around an isolated static charge.', false, 'Electrostatic field lines begin on positive and end on negative charges; they do not form closed loops.'),
      short('State two differences between electric field lines and magnetic field lines.', 'Electric field lines start and end on charges, magnetic field lines form closed loops; electric field lines can begin or end at a conductor surface at right angles, magnetic lines have no start or end.'),
    ],
  },
  'Electrostatic Potential and Capacitance': {
    ideas: ['Potential is work done per unit charge, V = W/q, and it is a scalar.', 'No work is done moving a charge along an equipotential surface.', 'C = Q/V; a dielectric of constant K raises capacitance K times.', 'Energy stored in a capacitor is ½CV².'],
    misconception: 'Students mix up potential and potential energy. Potential belongs to a point; potential energy belongs to a charge placed there.',
    activity: 'Sketch equipotential surfaces for a point charge and a dipole, then check that field lines cross them at right angles.',
    qs: [
      mcq('A parallel-plate capacitor is filled with a dielectric of constant K = 3. Its capacitance becomes', ['one third', 'unchanged', 'three times', 'nine times'], 2, 'C = Kε₀A/d, so it rises K times.'),
      tf('The electric field is always perpendicular to an equipotential surface.', true, 'If it had a component along the surface, work would be done moving charge along it.'),
      short('Why is the potential the same at every point inside a charged conductor?', 'The field inside is zero, so no work is done moving a test charge between any two points inside; the potential is constant and equal to the surface value.'),
    ],
  },
  'Current Electricity': {
    ideas: ['Ohm’s law: V = IR for ohmic conductors at constant temperature.', 'Resistivity of metals rises with temperature.', 'Kirchhoff’s junction rule conserves charge; the loop rule conserves energy.'],
    misconception: 'Students think current is “used up” by a resistor. The same current flows in and out; energy is transferred.',
    activity: 'Build a two-loop circuit on paper and label each junction and loop before applying Kirchhoff’s rules.',
    qs: [
      mcq('The resistivity of a copper wire as its temperature increases', ['decreases', 'stays the same', 'increases', 'becomes zero'], 2, 'Lattice vibrations increase, so collisions increase.'),
      tf('Kirchhoff’s junction rule is a statement of conservation of charge.', true, 'Charge cannot pile up at a junction.'),
      short('State Kirchhoff’s loop rule and the conservation law it follows from.', 'The algebraic sum of potential changes around any closed loop is zero; it follows from conservation of energy.'),
    ],
  },
  'Motion in a Straight Line': {
    ideas: ['Displacement is the change in position; distance is the path length.', 'The slope of an x–t graph is velocity; the slope of a v–t graph is acceleration.', 'For uniform acceleration: v = u + at, s = ut + ½at², v² = u² + 2as.'],
    misconception: 'Students read a v–t graph as a picture of the path. Ask what the area under it means.',
    activity: 'Walk a straight line in the corridor at different speeds while a partner times each 2 m, then plot x–t together.',
    qs: [
      mcq('The area under a velocity–time graph gives', ['acceleration', 'displacement', 'speed', 'jerk'], 1, 'Area = velocity × time = displacement.', 'Easy'),
      tf('A body can have zero velocity and non-zero acceleration at the same instant.', true, 'At the top of a vertical throw, v = 0 but a = g.'),
      short('A car moves 3 km east and then 4 km north. Find the distance travelled and the displacement.', 'Distance 7 km; displacement 5 km at about 53° north of east.'),
    ],
  },
  'Units and Measurement': {
    ideas: ['SI has seven base units.', 'Dimensional analysis checks equations and converts units.', 'Significant figures show the precision of a measurement.'],
    misconception: 'Students believe a dimensionally correct equation must be right. It can still have wrong numerical factors.',
    activity: 'Measure the same pencil with a ruler and a vernier calliper and compare the significant figures.',
    qs: [
      mcq('The dimensional formula of force is', ['[MLT⁻¹]', '[MLT⁻²]', '[ML²T⁻²]', '[M⁰LT⁻²]'], 1, 'F = ma, so [M][LT⁻²].', 'Easy'),
      tf('A dimensionally correct equation is always physically correct.', false, 'Dimensionless constants cannot be checked this way.'),
      short('How many significant figures are in 0.00520? Explain.', 'Three: leading zeros are not significant; the trailing zero after 2 is.'),
    ],
  },
}

export type Grounding = { course: Course; chapter: CourseChapter; lessons: string[]; resources: string[] } | { error: string }
/** Grounds a request in the APPROVED version of a course chapter. Drafts can't use unapproved content. */
export function ground(course: Course | undefined, chapterId: string): Grounding {
  if (!course) return { error: 'Choose a course.' }
  const live = learnerContent(course)
  if (!live) return { error: `“${course.title}” has no approved version yet. The assistant only uses approved course material.` }
  const chapter = live.chapters.find(c => c.id === chapterId) ?? live.chapters[0]
  if (!chapter) return { error: 'The approved version has no chapters.' }
  return { course, chapter, lessons: chapter.lessons.map(l => l.title), resources: chapter.lessons.flatMap(l => l.resources.map(r => `${r.title} (${r.type})`)) }
}

const generic = (title: string): Notes => ({
  ideas: [`The key definitions and units in ${title}.`, `How the main relationships in ${title} are derived and when they apply.`, `Solving standard numerical problems from ${title}.`],
  misconception: `Check which ideas from ${title} students tend to apply outside the conditions where they hold.`,
  activity: `Pairs explain one idea from ${title} to each other in two minutes, then swap.`,
  qs: [],
})
const notesFor = (ch: CourseChapter) => NOTES[ch.title] ?? generic(ch.title)

export function lessonPlan(g: Exclude<Grounding, { error: string }>, focus: string, minutes: number) {
  const n = notesFor(g.chapter)
  const topic = focus.trim() || g.lessons[0] || g.chapter.title
  const main = Math.max(10, minutes - 20)
  return [
    `## Lesson plan: ${topic}`,
    `${g.course.title}, chapter “${g.chapter.title}”. ${minutes} minutes.`,
    '## Learning objectives',
    ...n.ideas.slice(0, 3).map(i => `- ${i}`),
    `## Starter (5 min)`,
    `- ${n.activity}`,
    `## Main teaching (${main} min)`,
    ...g.lessons.slice(0, 3).map(l => `- Work through “${l}”.`),
    ...(g.resources.length ? [`- Use: ${g.resources.slice(0, 3).join(', ')}.`] : []),
    `## Watch for`,
    `- ${n.misconception}`,
    `## Check for understanding (10 min)`,
    `- Three quick questions on the board; students answer on mini whiteboards.`,
    `## Homework (5 min to set)`,
    `- One practice set from the chapter's approved worksheet.`,
  ].join('\n')
}

export function explanation(g: Exclude<Grounding, { error: string }>, topic: string, level: 'Simple' | 'Standard' | 'Challenge') {
  const n = notesFor(g.chapter)
  const t = topic.trim() || g.chapter.title
  return [
    `## ${t}`,
    level === 'Simple' ? `In short: ${n.ideas[0]}` : n.ideas[0],
    ...n.ideas.slice(1, level === 'Simple' ? 2 : 4).map(i => `- ${i}`),
    `## Common mistake`,
    `- ${n.misconception}`,
    ...(level === 'Challenge' ? ['## Stretch', `- Ask: where does this idea stop working? Use a case from “${g.lessons.at(-1) ?? g.chapter.title}”.`] : []),
    `## From your course`,
    ...(g.resources.length ? g.resources.slice(0, 3).map(r => `- ${r}`) : ['- No resources in this chapter yet.']),
  ].join('\n')
}

export function questions(g: Exclude<Grounding, { error: string }>, count: number, author: string): BankQuestion[] {
  const n = notesFor(g.chapter)
  const base = n.qs.length ? n.qs : [
    mcq(`Which statement about ${g.chapter.title} is correct?`, ['[Edit: correct statement]', '[Edit: distractor]', '[Edit: distractor]', '[Edit: distractor]'], 0, '[Edit: explain why]'),
    short(`Explain one key idea from “${g.lessons[0] ?? g.chapter.title}” in your own words.`, '[Edit: model answer]'),
  ]
  return Array.from({ length: Math.min(count, base.length) }, (_, i) => ({
    ...structuredClone(base[i]), id: uid(), marks: DEFAULT_MARKS[base[i].type],
    subject: g.course.subject, chapter: g.chapter.title, level: g.course.level, stream: g.course.stream,
    tags: ['ai-draft'], review: 'Draft' as const, pools: [], author, updatedAt: stamp(), source: 'AI draft' as const,
  }))
}

export function resources(g: Exclude<Grounding, { error: string }>, library: Material[]) {
  const words = g.chapter.title.toLowerCase().split(/\W+/).filter(w => w.length > 4)
  const used = new Set(g.resources.map(r => r.replace(/ \(.*\)$/, '')))
  const hits = library.filter(m => !used.has(m.title) && words.some(w => `${m.title} ${m.description}`.toLowerCase().includes(w))).slice(0, 4)
  return [
    `## Suggested for “${g.chapter.title}”`,
    ...(hits.length ? hits.map(m => `- ${m.title} (${m.type}, already in your library)`) : ['- Nothing else in your library matches this chapter.']),
    '## Ideas to create',
    `- A one-page formula and definition sheet for ${g.chapter.title}.`,
    `- A 10-question practice quiz built from approved question-bank items.`,
    `- A short screen recording working through one past-paper problem.`,
  ].join('\n')
}
