export { MemberName } from './ui/MemberName';
export { usePerson, useLabelString } from './ui/use-person';
export { memberLabel, labelText, initialSource, hasVisibleNickname } from './model/member-label';

export { OwnNamesDialog } from './ui/OwnNamesDialog';

export { MemberList } from './ui/MemberList';

export { LeaveOrganizationSection } from './ui/LeaveOrganizationSection';

// F6: names inside sentences (system messages, group dialogs) and the active-member pages for the people picker
export { useSentenceName, type SentenceName } from './ui/sentence-name';
export { PeopleList, MAX_LISTED_NAMES } from './ui/PeopleList';
export { membersQuery, type MemberFilter } from './api/queries';

// F8: member search. The sidebar and the "From" filter use the combobox, the group picker the hook.
export { MemberCombobox } from './ui/MemberCombobox';
export { useMemberSearch } from './ui/use-member-search';
export { personOfHit } from './model/member-search';
