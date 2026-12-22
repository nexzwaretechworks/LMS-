import { accountHandlers } from './account';
import { creatorHandlers, curriculumHandlers, libraryHandlers, packageHandlers } from './content';
import { learningHandlers, notificationHandlers, subscriptionHandlers, userHandlers } from './operations';
import { schoolHandlers } from './schools';

export const handlers = [
  ...accountHandlers,
  ...schoolHandlers,
  ...creatorHandlers,
  ...curriculumHandlers,
  ...libraryHandlers,
  ...packageHandlers,
  ...subscriptionHandlers,
  ...learningHandlers,
  ...userHandlers,
  ...notificationHandlers,
];
