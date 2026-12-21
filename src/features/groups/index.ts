// Public API of the groups feature (F6). Import only from here (TRD 6.2). Groups imports timeline, conversations,
// members and organizations; nothing imports groups except app/ (Q1).
export { NewGroupButton } from './ui/NewGroupButton';
export { CreateGroupDialog, type CreateGroupDialogProps } from './ui/CreateGroupDialog';
export { GroupDetails } from './ui/GroupDetails';
export { PeoplePicker, type PeoplePickerProps } from './ui/PeoplePicker';
export { groupMembersQuery } from './api/queries';
export {
  GROUP_MAX_MEMBERS,
  GROUP_NAME_MAX,
  ADD_MAX_PEOPLE,
  CREATE_MAX_PEOPLE,
} from './model/group-rules';
