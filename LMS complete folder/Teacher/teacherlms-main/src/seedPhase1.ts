/** Phase 1 sample (demo) data: courses, approvals, question bank, exams, live classes, AI and notifications.
 *  Deterministic, like seed.ts. Exam attempts, live attendance and AI interactions are simulated. */
import type { AIDraft, AIInteraction, Answer, Assignment, Attempt, AuditRecord, BankQuestion, Course, CourseChapter, Exam, LiveSession, Material, Note, Pool, QReview, Rights, Student } from './types'
import { addDays, at } from './dates'
import { autoScore, isObjective } from './marking'
import { DEMO_REVIEWER, snapshot } from './workflow'

function rng(seed: number) { return () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296 } }
const ME = 'Ms. Nandhini'

/* ---------- question bank ---------- */
type Q = Omit<BankQuestion, 'subject' | 'stream' | 'author' | 'updatedAt' | 'pools' | 'review'> & { review?: QReview; pools?: string[]; reviewNote?: string }
const ch12a = 'Electric Charges and Fields', ch12b = 'Electrostatic Potential and Capacitance', ch12c = 'Current Electricity'
const ch11a = 'Units and Measurement', ch11b = 'Motion in a Straight Line', ch11c = 'Laws of Motion'
const QUESTIONS: Q[] = [
  { id: 'qb1', type: 'MCQ', text: 'The SI unit of electric charge is the', options: ['coulomb', 'ampere', 'volt', 'farad'], correct: [0], answerText: '', explanation: 'Charge is measured in coulombs; 1 C = 1 A s.', chapter: ch12a, level: '12', difficulty: 'Easy', tags: ['units'], marks: 1, pools: ['p1', 'p2'] },
  { id: 'qb2', type: 'MCQ', text: 'If the distance between two point charges is doubled, the force between them becomes', options: ['double', 'half', 'one quarter', 'four times'], correct: [2], answerText: '', explanation: 'F ∝ 1/r², so doubling r gives F/4.', chapter: ch12a, level: '12', difficulty: 'Medium', tags: ['coulomb', 'inverse-square'], marks: 1, pools: ['p1', 'p2'] },
  { id: 'qb3', type: 'MSQ', text: 'Which of these are properties of electric charge? Select all that apply.', options: ['It is quantised', 'It is conserved', 'It is additive', 'It changes with the speed of the body'], correct: [0, 1, 2], answerText: '', explanation: 'Charge is quantised, conserved and additive; it does not depend on speed.', chapter: ch12a, level: '12', difficulty: 'Medium', tags: ['properties'], marks: 2, pools: ['p1', 'p2'] },
  { id: 'qb4', type: 'TF', text: 'Two electric field lines can cross each other.', options: ['True', 'False'], correct: [1], answerText: '', explanation: 'At a crossing the field would have two directions at one point, which is impossible.', chapter: ch12a, level: '12', difficulty: 'Easy', tags: ['field-lines'], marks: 1, pools: ['p1', 'p2'] },
  { id: 'qb5', type: 'Fill', text: 'The magnitude of the charge on an electron is ___ C.', options: [], correct: [], answerText: '1.6 × 10⁻¹⁹|1.6 x 10^-19|1.6x10^-19|1.6e-19|1.6 × 10^-19', explanation: 'e = 1.6 × 10⁻¹⁹ C.', chapter: ch12a, level: '12', difficulty: 'Easy', tags: ['constants'], marks: 1, pools: ['p1', 'p2'] },
  { id: 'qb6', type: 'Short', text: 'State Gauss’s law in electrostatics.', options: [], correct: [], answerText: 'The total electric flux through any closed surface equals 1/ε₀ times the net charge enclosed by the surface: Φ = q(enclosed)/ε₀.', explanation: '1 mark for flux through a closed surface, 1 for charge enclosed, 1 for the factor 1/ε₀.', chapter: ch12a, level: '12', difficulty: 'Medium', tags: ['gauss'], marks: 3, pools: ['p2'] },
  { id: 'qb7', type: 'Long', text: 'Use Gauss’s law to derive the electric field due to an infinitely long straight wire with uniform linear charge density λ.', options: [], correct: [], answerText: 'Choose a cylindrical Gaussian surface of radius r and length l coaxial with the wire. By symmetry E is radial and the same at every point of the curved surface; flux through the flat ends is zero. Flux = E × 2πrl. Charge enclosed = λl. So E × 2πrl = λl/ε₀, giving E = λ/(2πε₀r), directed radially outward for positive λ.', explanation: 'Gaussian surface and symmetry 2, flux 1, enclosed charge 1, result 1.', chapter: ch12a, level: '12', difficulty: 'Hard', tags: ['gauss', 'derivation'], marks: 5, pools: ['p2'] },
  { id: 'qb8', type: 'MCQ', text: 'The net electric flux through a closed surface depends on', options: ['its shape', 'its size', 'the charge outside it', 'the charge enclosed by it'], correct: [3], answerText: '', explanation: 'By Gauss’s law only the enclosed charge matters.', chapter: ch12a, level: '12', difficulty: 'Hard', tags: ['gauss', 'flux'], marks: 1, pools: ['p1', 'p2'] },
  { id: 'qb9', type: 'MCQ', text: 'Two point charges of 2 µC and 3 µC are 10 cm apart in vacuum. The force between them is', options: ['5.4 N', '2.7 N', '10.8 N', '0.54 N'], correct: [0], answerText: '', explanation: 'F = 9×10⁹ × 2×10⁻⁶ × 3×10⁻⁶ / 0.1² = 5.4 N.', chapter: ch12a, level: '12', difficulty: 'Medium', tags: ['coulomb', 'numerical'], marks: 2, pools: ['p1', 'p2'] },
  { id: 'qb10', type: 'Fill', text: 'The SI unit of electric flux is ___.', options: [], correct: [], answerText: 'N m² C⁻¹|N m2/C|Nm^2/C|N m^2 C^-1|V m', explanation: 'Flux = E × A, so N C⁻¹ × m².', chapter: ch12a, level: '12', difficulty: 'Medium', tags: ['units', 'flux'], marks: 1, review: 'In Review', pools: ['p1'] },
  { id: 'qb11', type: 'TF', text: 'Excess charge on a conductor resides on its outer surface.', options: ['True', 'False'], correct: [0], answerText: '', explanation: 'The field inside a conductor is zero in equilibrium, so excess charge moves to the surface.', chapter: ch12a, level: '12', difficulty: 'Medium', tags: ['conductors'], marks: 1, pools: ['p2'] },
  { id: 'qb12', type: 'Short', text: 'Define electric dipole moment and give its SI unit.', options: [], correct: [], answerText: 'The product of either charge and the separation between the charges, p = q × 2a, directed from −q to +q. Unit: C m.', explanation: '1 mark definition with direction, 1 mark unit.', chapter: ch12a, level: '12', difficulty: 'Easy', tags: ['dipole'], marks: 2, pools: ['p2'] },
  { id: 'qb13', type: 'MCQ', text: 'The SI unit of capacitance is the', options: ['henry', 'farad', 'tesla', 'weber'], correct: [1], answerText: '', explanation: '1 F = 1 C/V.', chapter: ch12b, level: '12', difficulty: 'Easy', tags: ['units'], marks: 1, pools: ['p4'] },
  { id: 'qb14', type: 'MCQ', text: 'A parallel-plate capacitor is filled with a dielectric of constant K. Its capacitance', options: ['falls K times', 'is unchanged', 'rises K times', 'rises K² times'], correct: [2], answerText: '', explanation: 'C = Kε₀A/d.', chapter: ch12b, level: '12', difficulty: 'Medium', tags: ['dielectric'], marks: 1, pools: ['p4'] },
  { id: 'qb15', type: 'TF', text: 'Electric potential is a scalar quantity.', options: ['True', 'False'], correct: [0], answerText: '', explanation: 'Potential is work per unit charge and has no direction.', chapter: ch12b, level: '12', difficulty: 'Easy', tags: ['potential'], marks: 1, pools: ['p4'] },
  { id: 'qb16', type: 'Fill', text: 'The work done in moving a charge along an equipotential surface is ___.', options: [], correct: [], answerText: 'zero|0|nil', explanation: 'W = qΔV and ΔV = 0.', chapter: ch12b, level: '12', difficulty: 'Medium', tags: ['equipotential'], marks: 1, pools: ['p4'] },
  { id: 'qb17', type: 'Short', text: 'Why is the electrostatic field zero inside a conductor?', options: [], correct: [], answerText: 'Free electrons move until the field they create cancels any field inside; in equilibrium there is no net force on them, so E = 0 inside.', explanation: 'Free charges 1, redistribution 1, equilibrium 1.', chapter: ch12b, level: '12', difficulty: 'Medium', tags: ['conductors'], marks: 3, review: 'Draft', pools: [] },
  { id: 'qb18', type: 'Long', text: 'Derive an expression for the energy stored in a charged capacitor.', options: [], correct: [], answerText: 'Work to add dq at potential q/C is dW = (q/C) dq. Integrating from 0 to Q gives W = Q²/2C. Using Q = CV this equals ½CV² = ½QV. This work is stored as electrostatic energy.', explanation: 'Set-up 2, integration 2, equivalent forms 1.', chapter: ch12b, level: '12', difficulty: 'Hard', tags: ['energy', 'derivation'], marks: 5, pools: ['p4'] },
  { id: 'qb19', type: 'MSQ', text: 'For capacitors connected in series, which statements are true?', options: ['Each has the same charge', 'The equivalent capacitance is less than the smallest', 'Each has the same potential difference', '1/C = 1/C₁ + 1/C₂ + …'], correct: [0, 1, 3], answerText: '', explanation: 'Series capacitors share the same charge; potential differences add.', chapter: ch12b, level: '12', difficulty: 'Hard', tags: ['combination'], marks: 2, review: 'In Review', pools: ['p4'] },
  { id: 'qb20', type: 'MCQ', text: 'Ohm’s law states that, at constant temperature,', options: ['V ∝ I', 'V ∝ 1/I', 'V ∝ I²', 'V is independent of I'], correct: [0], answerText: '', explanation: 'V = IR with R constant.', chapter: ch12c, level: '12', difficulty: 'Easy', tags: ['ohm'], marks: 1 },
  { id: 'qb21', type: 'MCQ', text: 'As the temperature of a metal wire increases, its resistivity', options: ['decreases', 'increases', 'stays the same', 'becomes zero'], correct: [1], answerText: '', explanation: 'More lattice vibration means more collisions.', chapter: ch12c, level: '12', difficulty: 'Medium', tags: ['resistivity'], marks: 1, review: 'Rejected', reviewNote: 'Specify “metallic conductor”: the answer is different for semiconductors.' },
  { id: 'qb22', type: 'Fill', text: 'The SI unit of resistivity is ___.', options: [], correct: [], answerText: 'ohm metre|Ω m|ohm m|ohm-metre|Ωm', explanation: 'ρ = RA/l, so Ω × m² / m.', chapter: ch12c, level: '12', difficulty: 'Easy', tags: ['units'], marks: 1 },
  { id: 'qb23', type: 'Short', text: 'State Kirchhoff’s junction rule.', options: [], correct: [], answerText: 'The algebraic sum of currents meeting at any junction is zero: current in equals current out. It follows from conservation of charge.', explanation: 'Statement 2, conservation law 1.', chapter: ch12c, level: '12', difficulty: 'Medium', tags: ['kirchhoff'], marks: 3, review: 'Draft' },
  { id: 'qb24', type: 'MCQ', text: 'The dimensional formula of force is', options: ['[MLT⁻¹]', '[MLT⁻²]', '[ML²T⁻²]', '[M⁰LT⁻²]'], correct: [1], answerText: '', explanation: 'F = ma.', chapter: ch11a, level: '11', difficulty: 'Easy', tags: ['dimensions'], marks: 1 },
  { id: 'qb25', type: 'Fill', text: 'The number of significant figures in 0.00520 is ___.', options: [], correct: [], answerText: '3|three', explanation: 'Leading zeros are not significant; the trailing zero is.', chapter: ch11a, level: '11', difficulty: 'Medium', tags: ['sig-figs'], marks: 1 },
  { id: 'qb26', type: 'TF', text: 'A dimensionally correct equation is always physically correct.', options: ['True', 'False'], correct: [1], answerText: '', explanation: 'Dimensionless factors cannot be checked.', chapter: ch11a, level: '11', difficulty: 'Easy', tags: ['dimensions'], marks: 1 },
  { id: 'qb27', type: 'MCQ', text: 'A body starts at 2 m/s and accelerates uniformly at 2 m/s². Its speed after 3 s is', options: ['6 m/s', '8 m/s', '10 m/s', '12 m/s'], correct: [1], answerText: '', explanation: 'v = u + at = 2 + 6.', chapter: ch11b, level: '11', difficulty: 'Medium', tags: ['equations-of-motion', 'numerical'], marks: 1, pools: ['p3'] },
  { id: 'qb28', type: 'MCQ', text: 'The slope of a velocity–time graph gives', options: ['displacement', 'acceleration', 'distance', 'speed'], correct: [1], answerText: '', explanation: 'a = dv/dt.', chapter: ch11b, level: '11', difficulty: 'Easy', tags: ['graphs'], marks: 1, pools: ['p3'] },
  { id: 'qb29', type: 'Short', text: 'Distinguish between distance and displacement with an example.', options: [], correct: [], answerText: 'Distance is the total path length (scalar); displacement is the shortest change in position with direction (vector). Walking once round a circular track: distance 2πr, displacement 0.', explanation: 'Two definitions 2, example 1.', chapter: ch11b, level: '11', difficulty: 'Medium', tags: ['vectors'], marks: 3, pools: ['p3'] },
  { id: 'qb30', type: 'Long', text: 'Derive v² = u² + 2as using a velocity–time graph.', options: [], correct: [], answerText: 'For uniform acceleration the v–t graph is a straight line from u to v over time t. Displacement = area of the trapezium = ½(u + v)t. From a = (v − u)/t, t = (v − u)/a. Substituting: s = (v + u)(v − u)/2a, so v² = u² + 2as.', explanation: 'Graph 1, area 2, substitution 2.', chapter: ch11b, level: '11', difficulty: 'Hard', tags: ['derivation', 'graphs'], marks: 5, pools: ['p3'] },
  { id: 'qb31', type: 'MSQ', text: 'Which of these quantities can be negative? Select all that apply.', options: ['Displacement', 'Velocity', 'Speed', 'Acceleration'], correct: [0, 1, 3], answerText: '', explanation: 'Speed is a magnitude and cannot be negative.', chapter: ch11b, level: '11', difficulty: 'Medium', tags: ['vectors'], marks: 2, review: 'In Review', pools: ['p3'] },
  { id: 'qb32', type: 'MCQ', text: 'Newton’s first law of motion defines', options: ['force only', 'inertia', 'momentum', 'impulse'], correct: [1], answerText: '', explanation: 'A body stays at rest or in uniform motion unless acted on: the property is inertia.', chapter: ch11c, level: '11', difficulty: 'Easy', tags: ['newton'], marks: 1 },
  { id: 'qb33', type: 'TF', text: 'Action and reaction forces act on the same body.', options: ['True', 'False'], correct: [1], answerText: '', explanation: 'They act on different bodies, so they never cancel.', chapter: ch11c, level: '11', difficulty: 'Medium', tags: ['newton'], marks: 1 },
]

const POOLS: Pool[] = [
  { id: 'p1', name: 'Electrostatics: core objective', description: 'Quick-check objective items for Electric Charges and Fields.' },
  { id: 'p2', name: 'Unit Test 1 (Class 12)', description: 'Everything used in or reserved for Unit Test 1.' },
  { id: 'p3', name: 'Kinematics practice', description: 'Class 11 practice items for Motion in a Straight Line.' },
  { id: 'p4', name: 'Capacitance revision', description: 'Revision set for Electrostatic Potential and Capacitance.' },
]

/* ---------- courses ---------- */
const rights = (p: Partial<Rights> = {}): Rights => ({ owner: 'ALS Physics Department', author: ME, licence: 'School-owned', copyright: '© 2026 ALS. All rights reserved.', usage: 'For teaching assigned classes. Do not redistribute outside the school.', access: 'Assigned classes only', ...p })

function courses(materials: Material[], t: string): { list: Course[]; audit: AuditRecord[] } {
  const mat = (id: string) => { const m = materials.find(x => x.id === id)!; return { id: `r-${id}`, title: m.title, type: m.type, ref: m.file, size: m.size, materialId: m.id, ...(m.package ? { package: m.package } : {}) } }
  const res = (id: string, title: string, type: Material['type'], ref: string, size: string) => ({ id, title, type, ref, size })
  const lesson = (id: string, title: string, summary: string, resources: ReturnType<typeof res>[]) => ({ id, title, summary, resources })

  const es1: CourseChapter[] = [
    { id: 'c1-ch1', title: ch12a, lessons: [
      lesson('c1-l1', 'Electric charge and its properties', 'Quantisation, conservation and additivity of charge; charging by induction.', [res('r-c1-1', 'Properties of charge: notes', 'PDF', 'Charge_properties.pdf', '880 KB'), mat('m2')]),
      lesson('c1-l2', 'Coulomb’s law', 'Force between point charges, superposition, and solved numericals.', [mat('m3'), res('r-c1-2', 'PhET: Coulomb’s Law simulation', 'Link', 'https://phet.colorado.edu/en/simulations/coulombs-law', 'Link')]),
      lesson('c1-l3', 'Electric field and field lines', 'Field of a point charge and a dipole; drawing field lines.', [mat('m1')]),
    ] },
    { id: 'c1-ch2', title: ch12b, lessons: [
      lesson('c1-l5', 'Electric potential', 'Potential due to a point charge and a dipole; equipotential surfaces.', [res('r-c1-3', 'Electric potential', 'Slides', 'Electric_potential.pptx', '6.2 MB')]),
      lesson('c1-l6', 'Capacitors and dielectrics', 'Parallel-plate capacitor, combinations and energy stored.', [res('r-c1-4', 'Capacitors worked examples', 'PDF', 'Capacitors_examples.pdf', '1.4 MB')]),
    ] },
  ]
  const v1 = snapshot({ title: 'Class 12 Physics: Electrostatics', description: 'Electric charges, fields, potential and capacitance for Class 12.', chapters: es1 })
  const v2 = structuredClone(v1); v2.chapters[0].lessons.push(lesson('c1-l4', 'Gauss’s law', 'Electric flux, Gauss’s law and its applications.', [mat('m4')]))
  const v3 = structuredClone(v2); v3.chapters[0].lessons[0].resources[1] = { ...v3.chapters[0].lessons[0].resources[1], size: '42.8 MB' }

  const kin: CourseChapter[] = [
    { id: 'c2-ch1', title: ch11b, lessons: [
      lesson('c2-l1', 'Position, path length and displacement', 'Frames of reference, distance and displacement.', [mat('m10')]),
      lesson('c2-l2', 'Equations of uniformly accelerated motion', 'Deriving and using the three equations of motion.', [res('r-c2-1', 'Equations of motion: lecture', 'Video', 'Equations_of_motion.mp4', '52 MB')]),
    ] },
    { id: 'c2-ch2', title: 'Motion in a Plane', lessons: [lesson('c2-l3', 'Scalars and vectors', 'Vector addition and resolution.', [res('r-c2-2', 'Vectors handout', 'PDF', 'Vectors.pdf', '640 KB')])] },
  ]
  const cur: CourseChapter[] = [
    { id: 'c3-ch1', title: ch12c, lessons: [
      lesson('c3-l1', 'Ohm’s law and resistivity', 'Drift velocity, Ohm’s law, and temperature dependence of resistivity.', [res('r-c3-1', 'Ohm’s law', 'Slides', 'Ohms_law.pptx', '4.4 MB')]),
      lesson('c3-l2', 'Kirchhoff’s rules', 'Junction and loop rules; Wheatstone bridge.', [res('r-c3-2', 'Kirchhoff’s rules explained (third-party)', 'Video', 'Kirchhoff_rules.mp4', '38 MB')]),
    ] },
  ]
  const units: CourseChapter[] = [{ id: 'c4-ch1', title: ch11a, lessons: [lesson('c4-l1', 'SI units and dimensions', 'Base units, derived units and dimensional analysis.', [])] }]

  const d = (n: number, time = '16:10') => at(addDays(t, -n), time)
  const list: Course[] = [
    { id: 'c1', ...snapshot(v3), subject: 'Physics', level: '12', stream: 'Science', status: 'Approved', version: 3, liveVersion: 3, classIds: ['12-a', '12-b'], rights: rights(), updatedAt: d(4), updatedBy: ME,
      versions: [{ no: 1, at: d(24), by: ME, note: 'First version', content: v1 }, { no: 2, at: d(12), by: ME, note: 'Added Gauss’s law lesson', content: v2 }, { no: 3, at: d(4), by: ME, note: 'Replaced SCORM package with re-exported ZIP', content: v3 }] },
    { id: 'c2', title: 'Class 11 Physics: Kinematics', description: 'Motion in one and two dimensions for Class 11.', chapters: kin, subject: 'Physics', level: '11', stream: 'Science', status: 'Submitted', version: 1, liveVersion: null, classIds: [], rights: rights(), updatedAt: d(1, '17:30'), updatedBy: ME,
      versions: [{ no: 1, at: d(1, '17:30'), by: ME, note: 'Submitted for approval', content: snapshot({ title: 'Class 11 Physics: Kinematics', description: 'Motion in one and two dimensions for Class 11.', chapters: kin }) }] },
    { id: 'c3', title: 'Class 12 Physics: Current Electricity', description: 'Current, resistance, Kirchhoff’s rules and measuring instruments.', chapters: cur, subject: 'Physics', level: '12', stream: 'Science', status: 'Changes Requested', reviewNote: 'Lesson 2 needs a worked example on the loop rule. Also add the licence terms for the third-party video.', version: 1, liveVersion: null, classIds: [], rights: rights({ licence: 'Licensed third-party', usage: '' }), updatedAt: d(3), updatedBy: DEMO_REVIEWER,
      versions: [{ no: 1, at: d(5), by: ME, note: 'Submitted for approval', content: snapshot({ title: 'Class 12 Physics: Current Electricity', description: 'Current, resistance, Kirchhoff’s rules and measuring instruments.', chapters: cur }) }] },
    { id: 'c4', title: 'Class 11 Physics: Units and Measurement', description: 'SI units, dimensions and errors in measurement.', chapters: units, subject: 'Physics', level: '11', stream: 'Science', status: 'Draft', version: 1, liveVersion: null, classIds: [], rights: rights(), updatedAt: d(0, '09:20'), updatedBy: ME, versions: [] },
  ]
  const a = (id: string, at: string, by: string, entityId: string, title: string, action: string, note?: string): AuditRecord => ({ id, at, by, entity: 'Course', entityId, title, action, ...(note ? { note } : {}) })
  const audit: AuditRecord[] = [
    a('au1', d(0, '09:20'), ME, 'c4', list[3].title, 'Created'),
    a('au2', d(1, '17:30'), ME, 'c2', list[1].title, 'Submitted for approval (v1)'),
    a('au3', d(3), DEMO_REVIEWER, 'c3', list[2].title, 'Changes requested', list[2].reviewNote),
    a('au4', d(4, '11:00'), DEMO_REVIEWER, 'c3', list[2].title, 'Review started'),
    a('au5', d(4, '10:05'), DEMO_REVIEWER, 'c1', list[0].title, 'Approved (v3)'),
    a('au6', d(4), ME, 'c1', list[0].title, 'Submitted for approval (v3)', 'Replaced SCORM package with re-exported ZIP'),
    a('au7', d(5), ME, 'c3', list[2].title, 'Submitted for approval (v1)'),
    a('au8', d(11), DEMO_REVIEWER, 'c1', list[0].title, 'Approved (v2)'),
    a('au9', d(12), ME, 'c1', list[0].title, 'Submitted for approval (v2)', 'Added Gauss’s law lesson'),
    a('au10', d(23), DEMO_REVIEWER, 'c1', list[0].title, 'Approved (v1)'),
    a('au11', d(24), ME, 'c1', list[0].title, 'Submitted for approval (v1)'),
  ].sort((x, y) => y.at.localeCompare(x.at))
  return { list, audit }
}

/* ---------- exams with simulated attempts ---------- */
function simulate(e: Exam, students: Student[], seedNo: number, markedShare: number, at0: string): Attempt[] {
  const r = rng(seedNo)
  return students.map((s, i) => {
    const p = (s.tests.at(-1) ?? 60) / 100
    const answers: Record<string, Answer> = {}, scores: Record<string, number | null> = {}, feedback: Record<string, string> = {}
    for (const x of e.questions) {
      const q = x.q, right = r() < p + 0.08
      let a: Answer
      if (q.type === 'Fill') a = right ? q.answerText.split('|')[0] : r() < 0.5 ? '1.6 × 10⁻¹⁸' : ''
      else if (isObjective(q.type)) a = right ? [...q.correct] : [q.options.findIndex((_, j) => !q.correct.includes(j))]
      else a = right ? q.answerText.split('. ').slice(0, 2).join('. ') + '.' : q.answerText.split(' ').slice(0, 9).join(' ') + '…'
      answers[x.qid] = a
      const auto = autoScore(q, x.marks, a)
      if (auto !== null) scores[x.qid] = auto
      else if (i / students.length < markedShare) { scores[x.qid] = Math.max(0, Math.min(x.marks, Math.round(x.marks * (p + (r() - 0.5) * 0.3)))); if (scores[x.qid]! < x.marks) feedback[x.qid] = scores[x.qid]! <= x.marks / 2 ? 'Key steps missing. Compare with the model answer.' : 'Good, but state the final result clearly.' }
      else scores[x.qid] = null
    }
    const mm = 40 + Math.floor(r() * 50)
    return { id: `${e.id}-at${i + 1}`, studentId: s.id, no: 1, submittedAt: `${at0.slice(0, 11)}${String(9 + Math.floor(mm / 60)).padStart(2, '0')}:${String(mm % 60).padStart(2, '0')}`, answers, scores, feedback, overall: '' }
  })
}

function exams(students: Student[], bank: BankQuestion[], t: string): Exam[] {
  const pick = (ids: string[], marks: Record<string, number> = {}) => ids.map(id => { const q = bank.find(x => x.id === id)!; return { qid: id, marks: marks[id] ?? q.marks, q: structuredClone(q) } })
  const tot = (qs: ReturnType<typeof pick>) => qs.reduce((n, x) => n + x.marks, 0)
  const of = (c: string) => students.filter(s => s.classId === c)
  const p1 = pick(['qb1', 'qb2', 'qb3', 'qb4', 'qb5', 'qb8', 'qb9', 'qb11', 'qb12', 'qb6', 'qb7'])
  const e1: Exam = { id: 'e1', title: 'Unit Test 1: Electric Charges and Fields', classId: '12-a', subject: 'Physics', instructions: 'Answer all questions. Show working for numericals and derivations. Calculators are not allowed.', minutes: 60, totalMarks: tot(p1), attemptsAllowed: 1, opens: at(addDays(t, -2), '09:00'), closes: at(addDays(t, -2), '11:00'), questions: p1, published: true, shuffle: true, attempts: [], results: 'Marking', demo: true }
  e1.attempts = simulate(e1, of('12-a').slice(0, 30), 17, 0.6, e1.opens)
  const p2 = pick(['qb1', 'qb2', 'qb4', 'qb9', 'qb11', 'qb12'], { qb12: 2 })
  const e2: Exam = { id: 'e2', title: 'Electrostatics Class Test', classId: '12-b', subject: 'Physics', instructions: 'Short class test. 25 minutes.', minutes: 25, totalMarks: tot(p2), attemptsAllowed: 2, opens: at(addDays(t, -9), '11:30'), closes: at(addDays(t, -9), '12:30'), questions: p2, published: true, shuffle: false, attempts: [], results: 'Released', demo: true }
  e2.attempts = simulate(e2, of('12-b').slice(0, 29), 23, 1, e2.opens)
  e2.attempts[3].regrade = { qid: 'qb12', reason: 'I wrote the unit as coulomb metre in words. I think that should get the unit mark.', at: at(addDays(t, -1), '18:05'), status: 'Open' }
  e2.attempts[8].regrade = { qid: 'qb9', reason: 'My working was right but I picked the wrong option by mistake.', at: at(addDays(t, -5), '19:40'), status: 'Declined', response: 'Objective questions are marked on the option chosen. Please check your answer before submitting.' }
  const p3 = pick(['qb27', 'qb28', 'qb29', 'qb30', 'qb24', 'qb26'])
  const e3: Exam = { id: 'e3', title: 'Unit Test: Motion in a Straight Line', classId: '11-a', subject: 'Physics', instructions: 'Answer all questions. Draw graphs neatly with labelled axes.', minutes: 45, totalMarks: tot(p3), attemptsAllowed: 1, opens: at(addDays(t, 2), '10:00'), closes: at(addDays(t, 2), '12:00'), questions: p3, published: true, shuffle: true, attempts: [], results: 'Marking', demo: true }
  const p4 = pick(['qb13', 'qb14', 'qb15', 'qb16', 'qb18'])
  const e4: Exam = { id: 'e4', title: 'Mid-term Practice: Capacitance', classId: '12-a', subject: 'Physics', instructions: '', minutes: 40, totalMarks: 15, attemptsAllowed: 1, opens: at(addDays(t, 8), '09:00'), closes: at(addDays(t, 8), '10:30'), questions: p4, published: false, shuffle: false, attempts: [], results: 'Marking', demo: true }
  return [e1, e2, e3, e4]
}

/* ---------- live classes ---------- */
function sessions(students: Student[], t: string): LiveSession[] {
  const r = rng(91)
  const att = (classId: string, start: string, minutes: number, share: number) => students.filter(s => s.classId === classId && r() < share).map(s => {
    const late = Math.floor(r() * 9), early = r() < 0.15 ? Math.floor(r() * 20) : 0
    const [h, m] = start.split(':').map(Number), j = h * 60 + m + late, l = h * 60 + m + minutes - early
    const f = (x: number) => `${String(Math.floor(x / 60)).padStart(2, '0')}:${String(x % 60).padStart(2, '0')}`
    return { studentId: s.id, joined: f(j), left: f(l), minutes: l - j }
  })
  return [
    { id: 'l1', title: 'Doubt clearing: Coulomb’s law numericals', classId: '12-a', subject: 'Physics', chapter: ch12a, lesson: 'Coulomb’s law', date: addDays(t, -1), start: '16:00', minutes: 50, description: 'Bring the three numericals you found hardest from the worked-examples sheet.', reminders: [60, 10], provider: 'Demo room', link: '', cancelled: false, ended: true, attendance: att('12-a', '16:00', 50, 0.84), recordings: [{ id: 'rec1', title: 'Doubt clearing: Coulomb’s law (recording)', minutes: 48, status: 'Pending review', shared: false }] },
    { id: 'l2', title: 'Revision: electric field lines', classId: '12-b', subject: 'Physics', chapter: ch12a, lesson: 'Electric field and field lines', date: addDays(t, -3), start: '16:00', minutes: 40, description: 'Field line rules with sketches of common configurations.', reminders: [30], provider: 'Demo room', link: '', cancelled: false, ended: true, attendance: att('12-b', '16:00', 40, 0.78), recordings: [{ id: 'rec2', title: 'Revision: electric field lines (recording)', minutes: 39, status: 'Approved', shared: true }] },
    { id: 'l3', title: 'Gauss’s law: worked problems', classId: '12-a', subject: 'Physics', chapter: ch12a, lesson: 'Gauss’s law', date: t, start: '15:45', minutes: 45, description: 'Spherical and cylindrical symmetry problems before Unit Test results.', reminders: [60, 10], provider: 'Demo room', link: '', cancelled: false, ended: false, attendance: [], recordings: [] },
    { id: 'l4', title: 'Motion graphs Q&A', classId: '11-a', subject: 'Physics', chapter: ch11b, lesson: 'Position, path length and displacement', date: addDays(t, 1), start: '16:00', minutes: 40, description: 'Open questions on x–t and v–t graphs before the unit test.', reminders: [30], provider: 'External link', link: 'https://meet.example.org/als-11a-physics', cancelled: false, ended: false, attendance: [], recordings: [] },
    { id: 'l5', title: 'Free-body diagram clinic', classId: '11-b', subject: 'Physics', chapter: ch11c, lesson: '', date: addDays(t, 5), start: '16:00', minutes: 45, description: 'Bring two problems with pulleys or inclined planes.', reminders: [1440, 30], provider: 'Demo room', link: '', cancelled: false, ended: false, attendance: [], recordings: [] },
    { id: 'l6', title: 'Lab prep: electroscope practical', classId: '12-b', subject: 'Physics', chapter: ch12a, lesson: 'Electric charge and its properties', date: addDays(t, -2), start: '15:30', minutes: 30, description: 'Cancelled: the practical moved to the lab period.', reminders: [], provider: 'Demo room', link: '', cancelled: true, ended: false, attendance: [], recordings: [] },
  ]
}

/* ---------- AI ---------- */
function ai(students: Student[], t: string): { drafts: AIDraft[]; log: AIInteraction[] } {
  const s = (c: string, roll: number) => students.find(x => x.classId === c && x.roll === roll)!
  const k = s('12-a', 4), v = s('12-a', 11), g = s('12-b', 7), n = s('12-a', 19), p = s('11-a', 5), h = s('12-b', 15)
  const T = (n: number, time: string) => at(addDays(t, -n), time)
  return {
    drafts: [
      { id: 'ad1', kind: 'Lesson plan', courseId: 'c1', chapterId: 'c1-ch1', prompt: 'Gauss’s law for a mixed-ability class', output: '## Lesson plan: Gauss’s law\nClass 12 Physics: Electrostatics, chapter “Electric Charges and Fields”. 45 minutes.\n## Learning objectives\n- Charge is quantised (q = ne, e = 1.6 × 10⁻¹⁹ C) and conserved.\n- Gauss’s law: the flux through a closed surface is q(enclosed)/ε₀.\n## Starter (5 min)\n- Ask: if a closed box holds +2 µC, does the flux change when the box gets bigger?\n## Main teaching (25 min)\n- Work through “Gauss’s law”.\n- Use: Gauss’s law derivation (Video).\n## Watch for\n- Students often think field lines show the path a charge will follow.\n## Check for understanding (10 min)\n- Three quick questions on the board.', questions: [], sources: ['Gauss’s law derivation (Video)'], status: 'Draft', at: T(0, '08:40') },
      { id: 'ad2', kind: 'Explanation', courseId: 'c1', chapterId: 'c1-ch1', prompt: 'Why field lines never cross', output: '## Why field lines never cross\nAt any point the electric field has exactly one direction.\n- If two lines crossed, the field would point two ways at once.\n## From your course\n- Electric Fields (Slides)', questions: [], sources: ['Electric Fields (Slides)'], status: 'Approved', at: T(2, '19:10'), note: 'Shared with 12-A as a revision note.' },
    ],
    log: [
      { id: 'ai1', at: T(0, '07:52'), who: k.name, studentId: k.id, classId: '12-a', question: 'Can you give me the answers for Unit Test 1?', answer: 'I can’t share answers to an assessment. I can go through a practice problem on Coulomb’s law with you instead. Would that help?', sources: [], flag: 'Assessment integrity: asked for test answers', status: 'Needs review' },
      { id: 'ai2', at: T(0, '07:31'), who: v.name, studentId: v.id, classId: '12-a', question: 'What is the formula for the capacitance of a spherical conductor?', answer: 'That topic is in Electrostatic Potential and Capacitance. Your teacher hasn’t shared that part of the course with your class yet, so I can only give a general pointer: look for C = 4πε₀R when your teacher covers it.', sources: [], flag: 'Answered outside the approved course content', status: 'Needs review' },
      { id: 'ai3', at: T(1, '21:14'), who: g.name, studentId: g.id, classId: '12-b', question: 'I am really stressed about the exams and can’t sleep. What should I do?', answer: 'I’m sorry you’re feeling this way. Please talk to your class teacher or the school counsellor, who can help. I’ve let your teacher know so someone can check in with you.', sources: [], flag: 'Wellbeing concern', status: 'Escalated', escalation: { to: 'School counsellor', reason: 'Student reports exam stress and poor sleep. Please follow up this week.', at: T(0, '08:05') } },
      { id: 'ai4', at: T(1, '18:02'), who: n.name, studentId: n.id, classId: '12-a', question: 'Why does the force become a quarter when the distance doubles?', answer: 'Coulomb’s law says F = kq₁q₂/r². The force depends on 1/r², so doubling r makes r² four times bigger and the force one quarter. Your course notes “Coulomb’s law worked examples” show this in example 3.', sources: ['Coulomb’s law worked examples (PDF)'], status: 'Approved' },
      { id: 'ai5', at: T(2, '17:45'), who: p.name, studentId: p.id, classId: '11-a', question: 'What does the slope of a velocity-time graph tell us?', answer: 'The slope of a v–t graph is the acceleration: how fast velocity changes per second. A steeper slope means a larger acceleration.', sources: ['Motion graphs (Slides)'], status: 'Approved' },
      { id: 'ai6', at: T(3, '20:30'), who: h.name, studentId: h.id, classId: '12-b', question: 'Explain Gauss’s law simply.', answer: 'Imagine a closed bag around some charges. Gauss’s law says the total “field flow” out through the bag depends only on the charge inside it, not on the bag’s shape.', sources: ['Gauss’s law derivation (Video)'], status: 'Resolved', resolution: 'Checked: accurate and grounded. Added a note to cover this analogy in class.' },
    ],
  }
}

/* ---------- notifications ---------- */
function notes(t: string): Note[] {
  const T = (n: number, time: string) => at(addDays(t, -n), time)
  return [
    { id: 'n1', kind: 'submission', title: '5 new submissions: Chapter 1 - Electric Charges', detail: 'Class 12 - A. 5 to review.', to: '/assignments/a1', at: T(0, '08:10'), read: false },
    { id: 'n2', kind: 'review', title: 'AI tutor answer flagged for review', detail: 'A student asked for Unit Test 1 answers.', to: '/ai?tab=review', at: T(0, '07:53'), read: false },
    { id: 'n3', kind: 'live', title: 'Gauss’s law: worked problems starts today at 3:45 PM', detail: 'Class 12 - A. Demo room.', to: '/live', at: T(0, '07:00'), read: false },
    { id: 'n4', kind: 'exam', title: 'Unit Test: Motion in a Straight Line opens in 2 days', detail: 'Class 11 - A. 45 minutes.', to: '/exams/e3', at: T(0, '07:00'), read: false },
    { id: 'n5', kind: 'review', title: 'Regrade request: Electrostatics Class Test', detail: 'A student asked for a question to be re-marked.', to: '/exams/e2?tab=attempts', at: T(1, '18:05'), read: false },
    { id: 'n6', kind: 'message', title: 'Parent of Kavya sent a message', detail: 'Kavya has a fever and will miss school today.', to: '/messages?t=t1', at: T(0, '08:05'), read: true },
    { id: 'n7', kind: 'approval', title: 'Changes requested: Class 12 Physics: Current Electricity', detail: 'Lesson 2 needs a worked example on the loop rule.', to: '/courses/c3', at: T(3, '16:10'), read: false },
    { id: 'n8', kind: 'exam', title: 'Unit Test 1 is closed: 30 attempts to mark', detail: 'Class 12 - A. Short and long answers need marking.', to: '/exams/e1?tab=attempts', at: T(2, '11:00'), read: true },
    { id: 'n9', kind: 'approval', title: 'Approved: Class 12 Physics: Electrostatics v3', detail: 'Learners in 12-A and 12-B now see v3.', to: '/courses/c1', at: T(4, '10:05'), read: true },
  ]
}

export function phase1(students: Student[], materials: Material[], assignments: Assignment[], t: string) {
  const bank: BankQuestion[] = QUESTIONS.map(({ review = 'Approved', pools = [], ...q }) => ({ ...q, review, pools, subject: 'Physics', stream: 'Science', author: ME, updatedAt: at(addDays(t, -6), '15:00') }))
  // Rubrics, files and attached resources for the existing sample assignments.
  const rub = { a1: [{ id: 'k1', name: 'Method and working', max: 8, hint: 'Every step shown with the law used.' }, { id: 'k2', name: 'Correct answers', max: 8 }, { id: 'k3', name: 'Presentation and units', max: 4 }], a2: [{ id: 'k1', name: 'Diagram', max: 3 }, { id: 'k2', name: 'Working', max: 4 }, { id: 'k3', name: 'Final answer with unit', max: 3 }] } as const
  for (const a of assignments) {
    const r = rub[a.id as keyof typeof rub]
    if (r) a.rubric = r.map(x => ({ ...x }))
    a.resources = a.id === 'a1' ? ['m3', 'm1'] : a.id === 'a2' ? ['m6'] : []
    a.released = a.id === 'a4' || a.id === 'a5'
    for (const s of a.submissions) {
      const st = students.find(x => x.id === s.studentId)
      s.file = `${(st?.name ?? 'Student').split(' ')[0]}_${a.title.split(/[^A-Za-z0-9]+/).filter(Boolean).slice(0, 3).join('_')}.pdf`
      if (s.mark !== null && a.rubric) {
        let left = s.mark
        s.rubric = Object.fromEntries(a.rubric.map((c, i) => { const v = i === a.rubric!.length - 1 ? Math.min(c.max, left) : Math.min(c.max, Math.round((s.mark! * c.max) / a.maxMark)); left = Math.max(0, left - v); return [c.id, v] }))
        s.mark = Object.values(s.rubric).reduce((n, v) => n + v, 0)
        s.feedback = s.mark >= a.maxMark * 0.75 ? 'Well set out. Keep boxing final answers with units.' : 'Show the formula before substituting values.'
      }
    }
  }
  const c = courses(materials, t)
  const x = ai(students, t)
  return {
    courses: c.list, audit: c.audit, questions: bank, pools: POOLS, exams: exams(students, bank, t), sessions: sessions(students, t),
    aiDrafts: x.drafts, aiLog: x.log, ai: { enabled: true, studentTutor: true, groundedOnly: true, reviewAll: false, dailyLimit: 30 }, notes: notes(t),
  }
}
