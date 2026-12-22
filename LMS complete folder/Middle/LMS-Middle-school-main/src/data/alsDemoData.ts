// ALS Middle School LMS – Phase 1 DEMO DATA
// ---------------------------------------------------------------------------
// EVERYTHING IN THIS FILE IS SAMPLE DATA FOR THE FRONTEND DEMONSTRATION.
// It is not connected to any ALS backend. Replace each block through the
// matching service in src/services/alsServices.ts when the real APIs exist:
//   accounts        -> identity / tenant service (real authentication)
//   question bank   -> approved teacher question-bank service
//   exams           -> secure exam delivery & server-side scoring
//   course notes    -> approved content store used for AI grounding (RAG)
//   notifications   -> notification service (in-app / push / email / SMS)
//   certificates    -> server-side certificate validation
//   live classes    -> live-class provider + attendance records
// ---------------------------------------------------------------------------

import type {
  DemoMeta, StudentAccount, ParentAccount, CourseNote, BankQuestion, Exam, ExamHistorySeed, Announcement,
  AlsNotification, NotificationCategory, AttendanceRecord, ApprovedRecording, CertificateRecord
} from '../types/models';

export const ALS_DEMO_META: DemoMeta = {
  mode: "demo",
  label: "Demo data",
  notice: "Sample data for demonstration. Not connected to ALS servers.",
  brandName: "ALS Middle School LMS",
  orgName: "Athena Learning Solutions",
  logo: "assets/brand/als-logo.png",
  logo3d: "assets/brand/als-logo-3d.png",
  mascot: "assets/brand/als-mascot.png",
  mascotOriginal: "assets/brand/als-mascot-original.jpg"
};

// Demo student accounts (one per class level). Storage is namespaced per account id.
export const ALS_STUDENT_ACCOUNTS: StudentAccount[] = [
  { id: "stu-0742", name: "Sowmiya S.", classLevel: 7, grade: "Class 7", section: "Section A", rollNo: "ALS-2024-0742", avatarUrl: "assets/student-avatar.jpg", initials: "SS" },
  { id: "stu-0611", name: "Arjun K.", classLevel: 6, grade: "Class 6", section: "Section B", rollNo: "ALS-2024-0611", avatarUrl: "", initials: "AK" },
  { id: "stu-0835", name: "Divya R.", classLevel: 8, grade: "Class 8", section: "Section A", rollNo: "ALS-2024-0835", avatarUrl: "", initials: "DR" }
];

// Demo parent accounts. A parent can only ever read the students in linkedStudentIds.
export const ALS_PARENT_ACCOUNTS: ParentAccount[] = [
  { id: "par-0742", name: "Mrs. Lakshmi S.", relation: "Mother", linkedStudentIds: ["stu-0742"] },
  { id: "par-0611", name: "Mr. Kumar A.", relation: "Father", linkedStudentIds: ["stu-0611"] }
];

// ---------------------------------------------------------------------------
// Approved course notes used to ground "Ask Lumi" answers (sample content).
// ---------------------------------------------------------------------------
export const ALS_COURSE_NOTES: CourseNote[] = [
  {
    id: "note-sci-1", subjectId: "science", chapterNumber: 1, chapterTitle: "Nutrition in Plants", classLevels: [6, 7, 8],
    sections: [
      { heading: "Autotrophs and heterotrophs", text: "Green plants make their own food, so they are called autotrophs. Animals and humans depend on plants or other animals for food, so they are heterotrophs." },
      { heading: "Photosynthesis", text: "Photosynthesis is the process by which green plants make food. Leaves use sunlight, water and carbon dioxide, with the help of the green pigment chlorophyll, to make glucose and release oxygen. Carbon dioxide + water, in sunlight with chlorophyll, gives glucose + oxygen." },
      { heading: "Stomata", text: "Tiny pores on the surface of leaves are called stomata. Carbon dioxide enters and oxygen leaves the leaf through the stomata." },
      { heading: "Other modes of nutrition", text: "Cuscuta (Amarbel) is a parasite that takes food from a host plant. Pitcher plants are insectivorous: they trap insects to get extra nitrogen. Fungi are saprotrophs that feed on dead and decaying matter." }
    ]
  },
  {
    id: "note-sci-2", subjectId: "science", chapterNumber: 2, chapterTitle: "The Cell", classLevels: [6, 7, 8],
    sections: [
      { heading: "What is a cell", text: "The cell is the basic structural and functional unit of life. Organisms made of a single cell, such as Amoeba and Paramecium, are unicellular. Plants and humans are multicellular." },
      { heading: "Parts of a cell", text: "The cell membrane controls what enters and leaves the cell. Cytoplasm is the jelly-like substance between the cell membrane and the nucleus, where organelles are found. The nucleus is the control centre of the cell and contains genetic material (DNA)." },
      { heading: "Mitochondria", text: "Mitochondria are called the powerhouse of the cell because they release energy from food during respiration." },
      { heading: "Plant cell and animal cell", text: "Plant cells have a rigid cell wall, chloroplasts and usually one large central vacuole. Animal cells have no cell wall and no chloroplasts, and their vacuoles are small or absent." },
      { heading: "Microscope", text: "Cells are too small to see with the naked eye, so we observe them with a microscope. Robert Hooke first observed cells in cork in 1665." }
    ]
  },
  {
    id: "note-sci-3", subjectId: "science", chapterNumber: 3, chapterTitle: "Heat", classLevels: [6, 7, 8],
    sections: [
      { heading: "Heat and temperature", text: "Heat is a form of energy that flows from a hotter object to a colder object. Temperature tells us how hot or cold an object is. It is measured with a thermometer in degrees Celsius." },
      { heading: "Thermometers", text: "A clinical thermometer measures body temperature and reads from 35 °C to 42 °C. Normal human body temperature is about 37 °C. A laboratory thermometer usually reads from -10 °C to 110 °C." },
      { heading: "Conduction", text: "Conduction is the transfer of heat through a solid from the hotter part to the colder part, without the material moving. Metals are good conductors; wood, plastic and air are poor conductors (insulators)." },
      { heading: "Convection", text: "Convection is the transfer of heat in liquids and gases by the movement of the heated liquid or gas itself. Sea breeze and land breeze are caused by convection." },
      { heading: "Radiation", text: "Radiation transfers heat without any medium, so it can travel through empty space. Heat from the Sun reaches the Earth by radiation. Dark surfaces absorb more heat than light surfaces." },
      { heading: "Woollen clothes", text: "Wool traps air between its fibres. Air is a poor conductor of heat, so woollen clothes keep us warm in winter." }
    ]
  },
  {
    id: "note-sci-4", subjectId: "science", chapterNumber: 4, chapterTitle: "Acids, Bases and Salts", classLevels: [7, 8],
    sections: [
      { heading: "Acids and bases", text: "Acids taste sour; lemon juice and vinegar contain acids. Bases taste bitter and feel soapy; baking soda and lime water are bases. Never taste unknown chemicals in the laboratory." },
      { heading: "Indicators", text: "Indicators show whether a substance is acidic or basic. Acids turn blue litmus red. Bases turn red litmus blue. Turmeric turns red in a basic solution." },
      { heading: "Neutralisation", text: "When an acid and a base react, they cancel each other's effect. This is neutralisation, and it forms a salt and water. An antacid neutralises extra acid in the stomach." }
    ]
  },
  {
    id: "note-sci-5", subjectId: "science", chapterNumber: 5, chapterTitle: "Physical and Chemical Changes", classLevels: [7, 8],
    sections: [
      { heading: "Physical change", text: "In a physical change, properties such as shape, size or state change, but no new substance is formed. Melting ice and tearing paper are physical changes. Many physical changes can be reversed." },
      { heading: "Chemical change", text: "In a chemical change, one or more new substances are formed. Rusting of iron, burning of paper and curdling of milk are chemical changes. Signs include heat, light, gas, a colour change or a smell." },
      { heading: "Rusting", text: "Iron rusts when it is exposed to both oxygen and water (moisture). Painting, greasing or galvanising iron prevents rusting." }
    ]
  },
  {
    id: "note-math-1", subjectId: "maths", chapterNumber: 1, chapterTitle: "Integers & Operations", classLevels: [6, 7, 8],
    sections: [
      { heading: "Integers", text: "Integers are the numbers ..., -3, -2, -1, 0, 1, 2, 3, .... On a number line, numbers increase to the right." },
      { heading: "Rules of signs", text: "Positive times positive is positive. Negative times negative is positive. Positive times negative is negative. The same sign rules apply to division." }
    ]
  },
  {
    id: "note-math-2", subjectId: "maths", chapterNumber: 2, chapterTitle: "Fractions", classLevels: [6, 7, 8],
    sections: [
      { heading: "What is a fraction", text: "A fraction shows a part of a whole. The top number is the numerator and the bottom number is the denominator. In a proper fraction the numerator is smaller than the denominator, for example 3/5." },
      { heading: "Adding fractions", text: "To add or subtract fractions with different denominators, first make the denominators equal using the LCM. Example: 1/2 + 1/3 = 3/6 + 2/6 = 5/6." },
      { heading: "Multiplying fractions", text: "To multiply fractions, multiply the numerators together and the denominators together. Example: 2/5 x 3/4 = 6/20 = 3/10." },
      { heading: "Dividing fractions", text: "To divide by a fraction, multiply by its reciprocal. Keep the first fraction, change division to multiplication, and flip the second fraction. Example: 1/2 divided by 3/4 = 1/2 x 4/3 = 4/6 = 2/3." },
      { heading: "Reciprocal", text: "The reciprocal of a fraction is found by swapping the numerator and denominator. The reciprocal of 5/8 is 8/5." }
    ]
  },
  {
    id: "note-math-4", subjectId: "maths", chapterNumber: 4, chapterTitle: "Simple Equations", classLevels: [6, 7, 8],
    sections: [
      { heading: "Equation", text: "An equation is a statement that two expressions are equal, such as x + 5 = 12. The value of the variable that makes the equation true is called the solution." },
      { heading: "Solving", text: "Do the same operation on both sides to keep the equation balanced. For x + 5 = 12, subtract 5 from both sides: x = 7. For 3x = 18, divide both sides by 3: x = 6." }
    ]
  },
  {
    id: "note-math-5", subjectId: "maths", chapterNumber: 5, chapterTitle: "Algebra", classLevels: [7, 8],
    sections: [
      { heading: "Variables and terms", text: "A variable is a letter, such as x or y, that stands for a number. In the expression 4x + 3, 4x and 3 are terms and 4 is the coefficient of x." },
      { heading: "Like terms", text: "Like terms have the same variables with the same powers. You can add like terms: 3x + 5x = 8x. Unlike terms such as 3x and 5y cannot be combined." }
    ]
  },
  {
    id: "note-soc-1", subjectId: "social", chapterNumber: 1, chapterTitle: "Our Environment", classLevels: [6, 7, 8],
    sections: [
      { heading: "Environment", text: "Our environment is everything around us: natural parts such as land, water, air and living things, and human-made parts such as buildings, roads and bridges." },
      { heading: "Domains", text: "The Earth has four domains: the lithosphere (land), hydrosphere (water), atmosphere (air) and biosphere (the zone where life exists)." },
      { heading: "Ecosystem", text: "An ecosystem is a system formed by living things interacting with each other and with their surroundings, such as a pond or a forest." }
    ]
  },
  {
    id: "note-soc-2", subjectId: "social", chapterNumber: 2, chapterTitle: "Inside Our Earth", classLevels: [7, 8],
    sections: [
      { heading: "Layers", text: "The Earth has three layers: the crust (outermost and thinnest), the mantle, and the core. The core is made mainly of nickel and iron." },
      { heading: "Rocks", text: "There are three types of rocks: igneous rocks form from cooled magma, sedimentary rocks form from layers of deposited material, and metamorphic rocks form when rocks change under heat and pressure." }
    ]
  },
  {
    id: "note-eng-1", subjectId: "english", chapterNumber: 1, chapterTitle: "Nouns", classLevels: [6, 7, 8],
    sections: [
      { heading: "Nouns", text: "A noun is the name of a person, place, animal, thing or idea. Proper nouns name a particular one and start with a capital letter, like Chennai. Common nouns are general names, like city." },
      { heading: "Collective nouns", text: "A collective noun names a group, such as a flock of birds or a team of players." }
    ]
  },
  {
    id: "note-eng-3", subjectId: "english", chapterNumber: 3, chapterTitle: "Verbs", classLevels: [6, 7, 8],
    sections: [
      { heading: "Verbs", text: "A verb is an action or being word, such as run, write, is or seem. Every sentence needs a verb." },
      { heading: "Forms", text: "Verbs have three main forms: base (go), past (went) and past participle (gone)." }
    ]
  },
  {
    id: "note-eng-4", subjectId: "english", chapterNumber: 4, chapterTitle: "Tenses", classLevels: [6, 7, 8],
    sections: [
      { heading: "Three tenses", text: "Tense shows the time of an action. Present tense: I write. Past tense: I wrote. Future tense: I will write." },
      { heading: "Continuous and perfect", text: "Present continuous shows an action happening now: She is reading. Present perfect shows a completed action connected to now: She has read the book." }
    ]
  }
];

// ---------------------------------------------------------------------------
// Approved question bank (DEMO). Mirrors the shape we expect from the teacher
// question-bank service: every question carries its class, subject, chapter,
// difficulty, type and approval status.
// type: mcq | true_false | multi_select | fill_blank | short_answer
// ---------------------------------------------------------------------------
export const ALS_QUESTION_BANK: BankQuestion[] = ([
  // Science – The Cell
  { id: "qb-sci-c-01", classLevel: 7, subjectId: "science", chapterNumber: 2, difficulty: "easy", type: "mcq", text: "What is the basic structural and functional unit of life?", options: ["Tissue", "Cell", "Organ", "Organ system"], answer: 1, marks: 1 },
  { id: "qb-sci-c-02", classLevel: 7, subjectId: "science", chapterNumber: 2, difficulty: "easy", type: "mcq", text: "Which organelle is called the powerhouse of the cell?", options: ["Ribosome", "Nucleus", "Mitochondria", "Vacuole"], answer: 2, marks: 1 },
  { id: "qb-sci-c-03", classLevel: 7, subjectId: "science", chapterNumber: 2, difficulty: "medium", type: "mcq", text: "Which part of the cell controls all its activities?", options: ["Cell wall", "Nucleus", "Cytoplasm", "Cell membrane"], answer: 1, marks: 1 },
  { id: "qb-sci-c-04", classLevel: 7, subjectId: "science", chapterNumber: 2, difficulty: "easy", type: "true_false", text: "Animal cells have a rigid cell wall.", answer: false, marks: 1 },
  { id: "qb-sci-c-05", classLevel: 7, subjectId: "science", chapterNumber: 2, difficulty: "medium", type: "multi_select", text: "Select ALL the structures found in plant cells but not in animal cells.", options: ["Cell wall", "Nucleus", "Chloroplast", "Cell membrane"], answer: [0, 2], marks: 2 },
  { id: "qb-sci-c-06", classLevel: 7, subjectId: "science", chapterNumber: 2, difficulty: "medium", type: "fill_blank", text: "The jelly-like substance between the cell membrane and the nucleus is called ________.", answer: ["cytoplasm"], marks: 2 },
  { id: "qb-sci-c-07", classLevel: 7, subjectId: "science", chapterNumber: 2, difficulty: "hard", type: "short_answer", text: "In 2–3 sentences, explain why plant cells need chloroplasts but animal cells do not.", answer: null, rubric: "Mentions photosynthesis / plants make their own food; animals get food from outside.", marks: 3 },
  { id: "qb-sci-c-08", classLevel: 6, subjectId: "science", chapterNumber: 2, difficulty: "easy", type: "true_false", text: "We need a microscope to see most cells.", answer: true, marks: 1 },
  // Science – Heat
  { id: "qb-sci-h-01", classLevel: 7, subjectId: "science", chapterNumber: 3, difficulty: "easy", type: "mcq", text: "Normal human body temperature is about:", options: ["32 °C", "37 °C", "40 °C", "100 °C"], answer: 1, marks: 1 },
  { id: "qb-sci-h-02", classLevel: 7, subjectId: "science", chapterNumber: 3, difficulty: "medium", type: "mcq", text: "Heat from the Sun reaches the Earth by:", options: ["Conduction", "Convection", "Radiation", "Insulation"], answer: 2, marks: 1 },
  { id: "qb-sci-h-03", classLevel: 7, subjectId: "science", chapterNumber: 3, difficulty: "medium", type: "true_false", text: "Metals are poor conductors of heat.", answer: false, marks: 1 },
  { id: "qb-sci-h-04", classLevel: 7, subjectId: "science", chapterNumber: 3, difficulty: "easy", type: "true_false", text: "Woollen clothes keep us warm because wool traps air, which is a poor conductor.", answer: true, marks: 1 },
  { id: "qb-sci-h-05", classLevel: 7, subjectId: "science", chapterNumber: 3, difficulty: "hard", type: "fill_blank", text: "Sea breeze and land breeze are caused by ________ currents.", answer: ["convection"], marks: 2 },
  // Science – Acids / Nutrition
  { id: "qb-sci-a-01", classLevel: 7, subjectId: "science", chapterNumber: 4, difficulty: "easy", type: "mcq", text: "Acids turn blue litmus paper:", options: ["Green", "Red", "Yellow", "Unchanged"], answer: 1, marks: 1 },
  { id: "qb-sci-n-01", classLevel: 7, subjectId: "science", chapterNumber: 1, difficulty: "easy", type: "mcq", text: "Tiny pores on leaves through which gases move are called:", options: ["Stomata", "Veins", "Roots", "Petals"], answer: 0, marks: 1 },
  // Maths – Fractions
  { id: "qb-mat-f-01", classLevel: 7, subjectId: "maths", chapterNumber: 2, difficulty: "easy", type: "mcq", text: "What is 2/5 × 3/4?", options: ["3/10", "5/9", "8/15", "6/9"], answer: 0, marks: 1 },
  { id: "qb-mat-f-02", classLevel: 7, subjectId: "maths", chapterNumber: 2, difficulty: "medium", type: "mcq", text: "What is 1/2 ÷ 1/4?", options: ["1/8", "2", "1/2", "4"], answer: 1, marks: 1 },
  { id: "qb-mat-f-03", classLevel: 7, subjectId: "maths", chapterNumber: 2, difficulty: "easy", type: "mcq", text: "Which fraction is equivalent to 2/3?", options: ["4/9", "6/9", "3/2", "2/6"], answer: 1, marks: 1 },
  { id: "qb-mat-f-04", classLevel: 7, subjectId: "maths", chapterNumber: 2, difficulty: "easy", type: "true_false", text: "The reciprocal of 5/8 is 8/5.", answer: true, marks: 1 },
  { id: "qb-mat-f-05", classLevel: 7, subjectId: "maths", chapterNumber: 2, difficulty: "medium", type: "fill_blank", text: "3/4 of 20 = ________", answer: ["15"], marks: 2 },
  { id: "qb-mat-f-06", classLevel: 7, subjectId: "maths", chapterNumber: 2, difficulty: "hard", type: "fill_blank", text: "Simplify 18/24 to its lowest terms: ________", answer: ["3/4"], marks: 2 },
  { id: "qb-mat-f-07", classLevel: 6, subjectId: "maths", chapterNumber: 2, difficulty: "easy", type: "mcq", text: "Which is a proper fraction?", options: ["7/4", "5/5", "3/8", "9/2"], answer: 2, marks: 1 },
  // Maths – Simple equations / Algebra
  { id: "qb-mat-e-01", classLevel: 7, subjectId: "maths", chapterNumber: 4, difficulty: "easy", type: "fill_blank", text: "Solve: x + 5 = 12. x = ________", answer: ["7"], marks: 2 },
  { id: "qb-mat-e-02", classLevel: 7, subjectId: "maths", chapterNumber: 4, difficulty: "medium", type: "fill_blank", text: "Solve: 3x = 18. x = ________", answer: ["6"], marks: 2 },
  { id: "qb-mat-e-03", classLevel: 7, subjectId: "maths", chapterNumber: 4, difficulty: "medium", type: "mcq", text: "If 2y − 4 = 10, then y equals:", options: ["3", "5", "7", "14"], answer: 2, marks: 1 },
  { id: "qb-mat-a-01", classLevel: 7, subjectId: "maths", chapterNumber: 5, difficulty: "easy", type: "true_false", text: "3x and 5y are like terms.", answer: false, marks: 1 },
  { id: "qb-mat-a-02", classLevel: 7, subjectId: "maths", chapterNumber: 5, difficulty: "medium", type: "multi_select", text: "Select ALL the like terms of 4x.", options: ["7x", "4y", "−x", "x²"], answer: [0, 2], marks: 2 },
  // English – Tenses / Verbs / Nouns
  { id: "qb-eng-t-01", classLevel: 7, subjectId: "english", chapterNumber: 4, difficulty: "easy", type: "mcq", text: "Choose the past tense: \"She ____ a letter yesterday.\"", options: ["writes", "wrote", "will write", "is writing"], answer: 1, marks: 1 },
  { id: "qb-eng-t-02", classLevel: 7, subjectId: "english", chapterNumber: 4, difficulty: "medium", type: "true_false", text: "\"He has finished his homework\" is in the present perfect tense.", answer: true, marks: 1 },
  { id: "qb-eng-v-01", classLevel: 7, subjectId: "english", chapterNumber: 3, difficulty: "easy", type: "fill_blank", text: "The past participle of 'go' is ________.", answer: ["gone"], marks: 2 },
  { id: "qb-eng-n-01", classLevel: 7, subjectId: "english", chapterNumber: 1, difficulty: "easy", type: "mcq", text: "Which is a collective noun?", options: ["Chennai", "flock", "happiness", "run"], answer: 1, marks: 1 }
] satisfies BankQuestion[]).map(q => Object.assign({ status: "approved", source: "demo-sample", approvedBy: "Demo teacher (sample)" }, q));

// ---------------------------------------------------------------------------
// Exams (DEMO). Questions are assembled from the approved bank by blueprint.
// ---------------------------------------------------------------------------
export const ALS_EXAMS: Exam[] = [
  {
    id: "exam-sci-ut1",
    title: "Science Unit Test 1 – The Cell & Heat",
    subjectId: "science", subjectTitle: "Science", classLevel: 7,
    durationMinutes: 20, maxAttempts: 1,
    availability: "open", windowLabel: "Open until 20 Dec 2026, 6:00 PM",
    teacher: "Ms. Revathi",
    instructions: [
      "This test has 4 sections. Answer every question you can.",
      "The timer starts when you press Start and keeps running if you leave the page.",
      "Your answers are saved automatically on this device as you go (demo autosave).",
      "Use Mark for review to come back to a question before submitting.",
      "You can submit only once. The test submits automatically when time runs out.",
      "Short answers are marked by your teacher after the test."
    ],
    sections: [
      { id: "A", title: "Section A – Multiple choice", filter: { subjectId: "science", chapterNumbers: [2, 3], types: ["mcq"] }, count: 4 },
      { id: "B", title: "Section B – True or false", filter: { subjectId: "science", chapterNumbers: [2, 3], types: ["true_false"] }, count: 3 },
      { id: "C", title: "Section C – Select all / fill in the blank", filter: { subjectId: "science", chapterNumbers: [2, 3], types: ["multi_select", "fill_blank"] }, count: 3 },
      { id: "D", title: "Section D – Short answer (teacher marked)", filter: { subjectId: "science", chapterNumbers: [2], types: ["short_answer"] }, count: 1 }
    ]
  },
  {
    id: "exam-math-pt2",
    title: "Maths Periodic Test 2 – Fractions & Equations",
    subjectId: "maths", subjectTitle: "Mathematics", classLevel: 7,
    durationMinutes: 15, maxAttempts: 1,
    availability: "open", windowLabel: "Open until 19 Dec 2026, 6:00 PM",
    teacher: "Mr. Karthik",
    instructions: [
      "This test has 2 sections.",
      "For fill-in answers, type a number or a fraction such as 3/4.",
      "Your answers are saved automatically on this device as you go (demo autosave).",
      "You can submit only once. The test submits automatically when time runs out."
    ],
    sections: [
      { id: "A", title: "Section A – Multiple choice & true/false", filter: { subjectId: "maths", chapterNumbers: [2, 4], types: ["mcq", "true_false"] }, count: 5 },
      { id: "B", title: "Section B – Fill in the answer", filter: { subjectId: "maths", chapterNumbers: [2, 4], types: ["fill_blank"] }, count: 4 }
    ]
  },
  {
    id: "exam-eng-gc",
    title: "English Grammar Check – Tenses & Verbs",
    subjectId: "english", subjectTitle: "English", classLevel: 7,
    durationMinutes: 10, maxAttempts: 1,
    availability: "upcoming", windowLabel: "Opens 18 Dec 2026, 9:00 AM",
    teacher: "Dr. Priya Roy",
    instructions: ["Opens on 18 Dec 2026."],
    sections: [
      { id: "A", title: "Section A – Grammar", filter: { subjectId: "english", chapterNumbers: [3, 4], types: ["mcq", "true_false", "fill_blank"] }, count: 4 }
    ]
  }
];

// Past exam results already published (DEMO history)
export const ALS_EXAM_HISTORY_SEED: ExamHistorySeed[] = [
  {
    examId: "exam-soc-ut1", title: "Social Science Unit Test 1 – Our Environment", subjectId: "social", subjectTitle: "Social Science",
    submittedAt: "2026-11-21T10:42:00", status: "published", teacher: "Mrs. Anitha",
    sections: [
      { id: "A", title: "Section A – Multiple choice", scored: 8, max: 8 },
      { id: "B", title: "Section B – True or false", scored: 4, max: 5 },
      { id: "C", title: "Section C – Short answer", scored: 5, max: 7 }
    ],
    teacherFeedback: "Very good understanding of the four domains. In Section C, add an example of an ecosystem to every answer."
  },
  {
    examId: "exam-eng-ut1", title: "English Unit Test 1 – Nouns & Pronouns", subjectId: "english", subjectTitle: "English",
    submittedAt: "2026-11-14T11:05:00", status: "published", teacher: "Dr. Priya Roy",
    sections: [
      { id: "A", title: "Section A – Grammar", scored: 9, max: 10 },
      { id: "B", title: "Section B – Writing", scored: 6, max: 10 }
    ],
    teacherFeedback: "Grammar is strong. Plan your paragraph before writing and check punctuation."
  }
];

// ---------------------------------------------------------------------------
// Teacher announcements & notification history (DEMO)
// ---------------------------------------------------------------------------
export const ALS_ANNOUNCEMENTS: Announcement[] = [
  { id: "ann-1", teacher: "Ms. Revathi", subject: "Science", date: "2026-12-11T16:00:00", title: "Bring your lab notebook on Monday", body: "We will observe onion peel cells under the microscope. Please bring your lab notebook and a pencil." },
  { id: "ann-2", teacher: "Mr. Karthik", subject: "Mathematics", date: "2026-12-10T12:30:00", title: "Periodic Test 2 is open", body: "Maths Periodic Test 2 covers Fractions and Simple Equations. It is open until 19 Dec." },
  { id: "ann-3", teacher: "Class Teacher", subject: "General", date: "2026-12-08T09:00:00", title: "Winter break schedule", body: "Live classes will pause from 24 Dec to 1 Jan. Recordings stay available." }
];

export const ALS_NOTIFICATION_SEED: AlsNotification[] = [
  { id: "n-1", category: "exam", title: "Science Unit Test 1 is open", body: "20 minutes • 1 attempt • closes 20 Dec.", createdAt: "2026-12-12T08:00:00", read: false, target: "14" },
  { id: "n-2", category: "assignment", title: "Cell Diagram – Science is due tomorrow", body: "10 marks. Upload a photo of your labelled diagram.", createdAt: "2026-12-12T07:30:00", read: false, target: "08" },
  { id: "n-3", category: "live", title: "Live class at 11:00 AM: Science – The Cell", body: "Ms. Revathi • 40 minutes.", createdAt: "2026-12-12T07:00:00", read: false, target: "12" },
  { id: "n-4", category: "announcement", title: "Ms. Revathi: Bring your lab notebook on Monday", body: "We will observe onion peel cells under the microscope.", createdAt: "2026-12-11T16:00:00", read: false, target: "16" },
  { id: "n-5", category: "learning", title: "New PDF notes: Chapter 3 – Heat", body: "10 pages added to Science › Heat.", createdAt: "2026-12-10T15:20:00", read: true, target: "04" },
  { id: "n-6", category: "result", title: "Result published: Social Science Unit Test 1", body: "You scored 17 / 20. Teacher feedback is available.", createdAt: "2026-11-22T17:00:00", read: true, target: "14" },
  { id: "n-7", category: "assignment", title: "English Essay graded: 14 / 15", body: "\"Vivid imagery and strong grammatical command throughout.\"", createdAt: "2026-11-12T13:10:00", read: true, target: "08" }
];

export const ALS_NOTIFICATION_CATEGORIES: NotificationCategory[] = [
  { id: "assignment", label: "Assignment updates", prefKey: "assignmentUpdates", color: "#1265B5" },
  { id: "exam", label: "Examination reminders", prefKey: "examReminders", color: "#F59A23" },
  { id: "announcement", label: "Teacher announcements", prefKey: "generalAnnouncements", color: "#17324D" },
  { id: "live", label: "Live-class reminders", prefKey: "liveClassReminders", color: "#DC2626" },
  { id: "learning", label: "Learning updates", prefKey: "learningUpdates", color: "#0EA5E9" },
  { id: "result", label: "Result publication", prefKey: "resultPublication", color: "#059669" }
];

// ---------------------------------------------------------------------------
// Live classes – attendance & approved recordings (DEMO)
// ---------------------------------------------------------------------------
export const ALS_LIVE_ATTENDANCE: AttendanceRecord[] = [
  { id: "past-1", title: "Science – Nutrition in Plants", subject: "Science", date: "2026-12-09", teacher: "Ms. Revathi", minutes: 40, attendedMinutes: 38, status: "present" },
  { id: "past-2", title: "Maths – Integers Revision", subject: "Mathematics", date: "2026-12-08", teacher: "Mr. Karthik", minutes: 40, attendedMinutes: 22, status: "partial" },
  { id: "past-3", title: "English – Creative Essay Workshop", subject: "English", date: "2026-11-16", teacher: "Dr. Priya Roy", minutes: 42, attendedMinutes: 42, status: "present" },
  { id: "past-4", title: "Social – Inside Our Earth", subject: "Social Science", date: "2026-11-14", teacher: "Mrs. Anitha", minutes: 45, attendedMinutes: 0, status: "absent" },
  { id: "past-5", title: "Science – The Cell (Part 1)", subject: "Science", date: "2026-11-12", teacher: "Ms. Revathi", minutes: 40, attendedMinutes: 40, status: "present" }
];

export const ALS_APPROVED_RECORDINGS: ApprovedRecording[] = [
  { id: "rec-1", liveId: "live-4", title: "English – Creative Essay Workshop", subject: "English", teacher: "Dr. Priya Roy", recordedOn: "16 Nov 2026", duration: "42 mins", approvedBy: "Dr. Priya Roy", approvedOn: "17 Nov 2026" },
  { id: "rec-2", liveId: null, title: "Science – Nutrition in Plants", subject: "Science", teacher: "Ms. Revathi", recordedOn: "9 Dec 2026", duration: "40 mins", approvedBy: "Ms. Revathi", approvedOn: "10 Dec 2026" },
  { id: "rec-3", liveId: null, title: "Science – The Cell (Part 1)", subject: "Science", teacher: "Ms. Revathi", recordedOn: "12 Nov 2026", duration: "40 mins", approvedBy: "Ms. Revathi", approvedOn: "13 Nov 2026" }
];

// ---------------------------------------------------------------------------
// Certificates issued (DEMO registry used by the demo verifier)
// ---------------------------------------------------------------------------
export const ALS_CERTIFICATE_REGISTRY: CertificateRecord[] = [
  { code: "ALS-SCI-2026-0842", certId: "cert_science", recipient: "Sowmiya S.", studentId: "stu-0742", title: "Science Excellence", grade: "Class 7", date: "05 Nov 2026", status: "issued" },
  { code: "ALS-QC-2026-0619", certId: "cert_quiz", recipient: "Sowmiya S.", studentId: "stu-0742", title: "Quiz Champion", grade: "Class 7", date: "01 Nov 2026", status: "issued" },
  { code: "ALS-AP-2026-0504", certId: "cert_assignment", recipient: "Sowmiya S.", studentId: "stu-0742", title: "Assignment Pro", grade: "Class 7", date: "28 Oct 2026", status: "issued" },
  { code: "ALS-SCI-2025-0117", certId: "cert_old", recipient: "Sowmiya S.", studentId: "stu-0742", title: "Science Explorer", grade: "Class 6", date: "14 Mar 2025", status: "revoked" }
];
