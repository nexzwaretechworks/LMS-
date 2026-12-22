import type { Db } from './db';
import { Fail, notFound, type User } from './http';

const denied = () => new Fail(403, 'This is outside the classes you teach.', 'forbidden');

/** Every class and subject this person may manage. Admins get the whole school, teachers only what they teach. */
export const teachingOf = (db: Db, user: User) =>
  db.all<{ class_id: string; subject_id: string; grade: number; section: string; subject: string; code: string }>(
    `select c.id as class_id, s.id as subject_id, c.grade, c.section, s.name as subject, s.code
     from classes c join subjects s on s.grade = c.grade
     where $1 or exists (select 1 from teaching t where t.teacher_id = $2 and t.class_id = c.id and t.subject_id = s.id)
     order by c.grade, c.section, s.position`, [user.role === 'admin', user.id]);

export async function canTeach(db: Db, user: User, classId: string, subjectId: string) {
  if (!(await teachingOf(db, user)).some((t) => t.class_id === classId && t.subject_id === subjectId)) throw denied();
}
/** Bank questions and materials belong to a subject, not to one class. */
export async function canTeachSubject(db: Db, user: User, subjectId: string) {
  if (!(await teachingOf(db, user)).some((t) => t.subject_id === subjectId)) throw denied();
}
export async function chapterForStaff(db: Db, user: User, chapterId: string) {
  const c = await db.one('select c.*, s.grade, s.name as subject from chapters c join subjects s on s.id = c.subject_id where c.id = $1', [chapterId]);
  if (!c) throw notFound();
  await canTeachSubject(db, user, c.subject_id);
  return c;
}
export async function studentGrade(db: Db, user: User) {
  const c = await db.one<{ grade: number; section: string }>('select grade, section from classes where id = $1', [user.classId]);
  if (!c) throw notFound();
  return c;
}
