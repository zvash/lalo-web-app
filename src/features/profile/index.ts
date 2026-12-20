import { lazy } from 'react';
export { meQuery } from './api/queries';
export { useUpdateMeMutation } from './api/mutations';
export const ProfileForm = lazy(async () => ({
  default: (await import('./ui/ProfileForm')).ProfileForm,
}));
