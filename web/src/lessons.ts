import type { LessonText } from './db'

export const isLessonComplete = (lesson: LessonText) => lesson.if.trim() !== '' && lesson.then.trim() !== ''
export const isLessonEmpty = (lesson: LessonText) => lesson.if.trim() === '' && lesson.then.trim() === ''
export const trimLesson = (lesson: LessonText) => ({ if: lesson.if.trim(), then: lesson.then.trim() })
