export type AdaView =
  | 'overview'
  | 'members'
  | 'fleet'
  | 'trips'
  | 'incidents'
  | 'mutual-aid'
  | 'meetings'
  | 'deleted-members'
  | 'payments'
  | 'dues-matrix'
  | 'overdue'
  | 'penalties'
  | 'ledger'
  | 'reports'
  | 'audit-log'
  | 'how-to-use'
  | 'settings';

export type LanguageCode = 'en' | 'am' | 'om' | 'ti' | 'so' | 'aa';

export type MemberGender = 'Female' | 'Male';
export type MemberStatus = 'Active' | 'Removed' | 'Deceased';
export const DEFAULT_MEMBER_ROLES = [
  'Member',
  'Chairman',
  'Vice Chairman',
  'Chairperson',
  'Assistant',
  'Manager',
  'Vice manager',
  'Accountant',
  'Treasurer',
  'Secretary',
  'Committee',
] as const;
export type MemberRole = string;

export type InsuranceType = 'Third-Party' | 'Comprehensive';

export interface SpouseDetails {
  name: string;
  age: number | '';
  occupation: string;
  phone: string;
  photoDataUrl?: string;
  faydaFrontDataUrl?: string;
  faydaBackDataUrl?: string;
}

export interface ChildDetails {
  id: string;
  name: string;
  gender: MemberGender;
  dateOfBirth: string;
  age: number | '';
  occupationOrGrade: string;
  photoDataUrl?: string;
  faydaFrontDataUrl?: string;
  faydaBackDataUrl?: string;
}

export interface AdaMember {
  id: string;
  memberId: string; // ADA-0000 format
  photoDataUrl?: string;
  fullName: string;
  phone: string;
  gender: MemberGender;
  dateOfBirth: string;
  age: number | '';
  bloodType: string;
  vehiclePlate: string;
  vehicleMakeModel?: string;
  trailerPlateOrChassis?: string;
  boloExpiry?: string;
  insuranceProvider?: string;
  insurancePolicyNumber?: string;
  insuranceType?: InsuranceType;
  insuranceExpiry?: string;
  insuranceImageDataUrl?: string;
  medicalExpiry?: string;
  highwayClearanceExpiry?: string;
  signatureDataUrl?: string;
  role: MemberRole;
  employer: string;
  location: string;
  joinDate: string;
  joinTime?: string;
  status: MemberStatus;
  emergencyContactName: string;
  emergencyContactPhone: string;
  licenseNumber: string;
  licenseExpiry: string;
  licenseImageDataUrl?: string;
  faydaFrontDataUrl?: string;
  faydaBackDataUrl?: string;
  isMarried: boolean;
  spouse?: SpouseDetails;
  children: ChildDetails[];
  deletedAt?: string;
  statusBeforeDelete?: MemberStatus;
  previousMemberId?: string;
  createdAt: string;
}

export type PaymentMethod =
  | 'Cash'
  | 'Telebirr'
  | 'CBE Birr'
  | 'E-Birr'
  | 'Abyssinia Bank'
  | 'Awash Bank'
  | 'Dashen Bank'
  | 'Sinqee Bank'
  | 'Cooperative Bank of Oromia';

export type PaymentApprovalStatus = 'Pending' | 'Approved' | 'Rejected';

export interface AdaPayment {
  id: string;
  reference: string;
  memberId: string; // references AdaMember.id
  categoryId: string;
  categoryName: string;
  customReason?: string;
  amount: number;
  method: PaymentMethod;
  date: string;
  time?: string;
  coveredMonths?: string[];
  coveredMonthsEc?: string[];
  coveredCalendar?: 'gregorian' | 'ethiopian';
  reviewerRole: string;
  status: PaymentApprovalStatus;
  confirmationMessage?: string;
  proofImageDataUrl?: string;
  note?: string;
  recordedBy: string;
  createdAt: string;
}

export type PenaltyStatus = 'Unpaid' | 'Paid';

export interface AdaPenalty {
  id: string;
  memberId: string;
  reason: string;
  isCustom: boolean;
  amount: number;
  date: string;
  time?: string;
  status: PenaltyStatus;
  paidDate?: string;
  paidTime?: string;
  recordedBy: string;
  note?: string;
  createdAt: string;
}

export interface AdaExpense {
  id: string;
  categoryId: string;
  categoryName: string;
  customReason?: string;
  amount: number;
  method: PaymentMethod;
  date: string;
  time?: string;
  description: string;
  recordedBy: string;
  createdAt: string;
}

export type TripStatus = 'Dispatched' | 'Completed' | 'Cancelled';

export interface AdaTrip {
  id: string;
  waybillRef: string;
  memberId: string;
  vehiclePlate: string;
  routeCorridor: string;
  cargoDescription: string;
  tonnage: number;
  dispatchDate: string;
  dispatchTime?: string;
  completedDate?: string;
  completedTime?: string;
  status: TripStatus;
  notes?: string;
  recordedBy: string;
  createdAt: string;
}

export type MutualAidType = 'Bereavement' | 'Road Accident' | 'Medical Support' | 'Family Support';
export type MutualAidStatus = 'Pending' | 'Paid';

export interface AdaMutualAidPayout {
  id: string;
  voucherRef: string;
  memberId: string;
  aidType: MutualAidType;
  beneficiaryName: string;
  amount: number;
  method: PaymentMethod;
  date: string;
  time?: string;
  status: MutualAidStatus;
  paidDate?: string;
  paidTime?: string;
  description: string;
  recordedBy: string;
  createdAt: string;
}

export type IncidentAdvanceKind =
  | 'Breakdown'
  | 'Cargo Incident'
  | 'Fuel Advance'
  | 'Toll Advance'
  | 'Roadside Repair';
export type IncidentAdvanceStatus = 'Open' | 'Settled';

export interface AdaIncidentAdvance {
  id: string;
  refCode: string;
  memberId: string;
  vehiclePlate: string;
  kind: IncidentAdvanceKind;
  amount: number;
  date: string;
  time?: string;
  locationOrCorridor: string;
  description: string;
  status: IncidentAdvanceStatus;
  settledDate?: string;
  settledTime?: string;
  recordedBy: string;
  createdAt: string;
}

export type MeetingType =
  | 'General Assembly'
  | 'Committee Meeting'
  | 'Emergency Meeting'
  | 'Safety & Route Briefing'
  | 'Financial Review'
  | 'Disciplinary Hearing';
export type MeetingStatus = 'Scheduled' | 'Completed' | 'Cancelled';
export type AttendanceStatus = 'Present' | 'Excused' | 'Absent';

export interface MeetingAgendaItem {
  id: string;
  topic: string;
  presenter?: string;
  discussionNotes: string;
  decision?: string;
}

export interface MeetingActionItem {
  id: string;
  task: string;
  assignedTo: string;
  dueDate?: string;
  done: boolean;
}

export interface MeetingAttendee {
  memberId: string;
  status: AttendanceStatus;
  note?: string;
}

export interface AdaMeeting {
  id: string;
  refCode: string;
  title: string;
  meetingType: MeetingType;
  date: string;
  time?: string;
  location: string;
  chairperson: string;
  status: MeetingStatus;
  summary: string;
  agendaItems: MeetingAgendaItem[];
  decisions: string[];
  actionItems: MeetingActionItem[];
  attendees: MeetingAttendee[];
  attachmentDataUrls?: string[];
  recordedBy: string;
  createdAt: string;
}

export type AuditAction =
  | 'Create'
  | 'Update'
  | 'Approve'
  | 'Reject'
  | 'Mark Paid'
  | 'Complete'
  | 'Settle'
  | 'Archive'
  | 'Restore'
  | 'Bulk Import'
  | 'Reset PIN'
  | 'Settings'
  | 'Backup Restore';

export type AuditEntityType =
  | 'Member'
  | 'Payment'
  | 'Penalty'
  | 'Expense'
  | 'Trip'
  | 'Mutual Aid'
  | 'Incident'
  | 'Meeting'
  | 'Settings';

export interface AdaAuditLogEntry {
  id: string;
  timestamp: string;
  date: string;
  time: string;
  actor: string;
  action: AuditAction;
  entityType: AuditEntityType;
  entityId: string;
  summary: string;
  details?: string;
}

export interface CategoryConfig {
  id: string;
  name: string;
  defaultAmount: number;
  archived: boolean;
  attachmentDataUrl?: string;
  attachmentName?: string;
}

export interface AdaSettings {
  id: 'primary';
  associationName: string;
  logoDataUrl?: string;
  officialStampDataUrl?: string;
  chairmanSignatureDataUrl?: string;
  currentUserName: string;
  currency: 'ETB';
  language: LanguageCode;
  defaultPrintLanguage?: LanguageCode;
  showEthiopianCalendar?: boolean;
  requireLogin?: boolean;
  loginUsername?: string;
  loginPassword?: string;
  monthlyDueAmount: number;
  monthlyDueDay: number;
  dailyLateCharge: number;
  monthlyDuesTarget: number;
  requirePaymentApproval: boolean;
  reviewerRoles: string[];
  memberRoles?: string[];
  portalFullAccessRoles?: string[];
  rolesSeededV2?: boolean;
  supabaseUrl?: string;
  supabaseAnonKey?: string;
  supabaseSyncKey?: string;
  autoSyncOnline?: boolean;
  lastSyncedAt?: string;
  incomingCategories: CategoryConfig[];
  outgoingCategories: CategoryConfig[];
  penaltyPresets: CategoryConfig[];
  theme: 'light' | 'dark';
}

export type SyncQueueEntity =
  | 'members'
  | 'payments'
  | 'penalties'
  | 'expenses'
  | 'trips'
  | 'mutualAid'
  | 'incidents'
  | 'meetings'
  | 'auditLogs'
  | 'settings'
  | 'resetPin';

export interface AdaSyncQueueItem {
  key: string; // `${entity}:${recordId}`
  entity: SyncQueueEntity;
  recordId: string;
  payload: unknown;
  queuedAt: string;
}

export interface AdaFullBackup {
  schemaVersion: number;
  exportedAt: string;
  app: 'ADA-System';
  preserveSettings?: boolean;
  settings?: AdaSettings;
  members: AdaMember[];
  payments: AdaPayment[];
  penalties: AdaPenalty[];
  expenses: AdaExpense[];
  trips?: AdaTrip[];
  mutualAid?: AdaMutualAidPayout[];
  incidents?: AdaIncidentAdvance[];
  meetings?: AdaMeeting[];
  auditLogs?: AdaAuditLogEntry[];
}
