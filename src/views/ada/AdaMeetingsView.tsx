import React, {useMemo, useState} from 'react';
import {
  CalendarClock,
  Check,
  CheckSquare,
  Download,
  Eye,
  FileText,
  MapPin,
  Pencil,
  Plus,
  Printer,
  Search,
  Square,
  Trash2,
  Upload,
  Users,
} from 'lucide-react';
import {ModalShell} from '../../components/ModalShell';
import {OccurredAtPicker} from '../../components/OccurredAtPicker';
import {StatusText} from '../../components/StatusText';
import {LANGUAGE_OPTIONS, translate, translateMeetingType} from '../../i18n/translations';
import type {
  AdaMeeting,
  AdaMember,
  AdaSettings,
  AttendanceStatus,
  LanguageCode,
  MeetingActionItem,
  MeetingAgendaItem,
  MeetingAttendee,
  MeetingStatus,
  MeetingType,
} from '../../types/ada';
import {formatEthiopianDate} from '../../utils/ethiopianCalendar';
import {
  downloadGroupAttendanceSheetHtml,
  downloadGroupMinutesHtml,
} from '../../utils/documentExports';
import {
  compareDateAndTimeDesc,
  compressImageToDataUrl,
  createId,
  currentTimeHHmm,
  downloadCsv,
  formatDate,
  formatTime12h,
  nextSequentialCode,
  todayIsoDate,
} from '../../utils/formatters';
import {ASSOCIATION_LOGO_PATH} from '../../utils/idCardExport';

interface AdaMeetingsViewProps {
  settings: AdaSettings;
  meetings: AdaMeeting[];
  members: AdaMember[];
  onSaveMeeting: (meeting: AdaMeeting, isUpdate?: boolean) => Promise<void>;
}

const MEETING_TYPES: MeetingType[] = [
  'General Assembly',
  'Committee Meeting',
  'Emergency Meeting',
  'Safety & Route Briefing',
  'Financial Review',
  'Disciplinary Hearing',
];

function createEmptyAgendaItem(): MeetingAgendaItem {
  return {
    id: createId('ag'),
    topic: '',
    presenter: '',
    discussionNotes: '',
    decision: '',
  };
}

function createEmptyActionItem(): MeetingActionItem {
  return {
    id: createId('act'),
    task: '',
    assignedTo: '',
    dueDate: '',
    done: false,
  };
}

export const AdaMeetingsView: React.FC<AdaMeetingsViewProps> = ({
  settings,
  meetings,
  members,
  onSaveMeeting,
}) => {
  const lang = settings.language;
  const showEc = settings.showEthiopianCalendar !== false;
  const defaultCal = showEc ? 'ethiopian' : 'gregorian';

  const activeMembers = useMemo(
    () =>
      members
        .filter((m) => !m.deletedAt && m.status === 'Active')
        .sort((a, b) => a.memberId.localeCompare(b.memberId)),
    [members]
  );
  const memberMap = useMemo(() => new Map(members.map((m) => [m.id, m])), [members]);

  const [searchQuery, setSearchQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<'All' | MeetingType>('All');
  const [showEditorModal, setShowEditorModal] = useState(false);
  const [editingMeeting, setEditingMeeting] = useState<AdaMeeting | null>(null);
  const [viewingMeeting, setViewingMeeting] = useState<AdaMeeting | null>(null);
  const [showPrintSheetModal, setShowPrintSheetModal] = useState(false);
  const [sheetMode, setSheetMode] = useState<'blank' | 'existing'>('blank');
  const [sheetSelectedId, setSheetSelectedId] = useState('');
  const [sheetMemberScope, setSheetMemberScope] = useState<'active' | 'all'>('active');
  const [sheetExtraRows, setSheetExtraRows] = useState<number>(5);
  const [sheetPrintLang, setSheetPrintLang] = useState<LanguageCode>(
    settings.defaultPrintLanguage ?? settings.language
  );
  const [sheetTitle, setSheetTitle] = useState('Monthly Association General Meeting & Safety Briefing');
  const [sheetMeetingType, setSheetMeetingType] = useState<string>('General Assembly');
  const [sheetDate, setSheetDate] = useState(todayIsoDate());
  const [sheetTime, setSheetTime] = useState('10:00');
  const [sheetLocation, setSheetLocation] = useState('Adama Main Edir Hall');
  const [sheetChairperson, setSheetChairperson] = useState(settings.currentUserName || '');
  const [sheetAgendaTopics, setSheetAgendaTopics] = useState(
    'Monthly dues reconciliation & arrears review\nDjibouti corridor road safety & weighbridge compliance\nEdir mutual aid fund updates & emergency support'
  );
  const [sheetNotes, setSheetNotes] = useState('');

  React.useEffect(() => {
    if (sheetMode === 'existing' && sheetSelectedId) {
      const mtg = meetings.find((m) => m.id === sheetSelectedId);
      if (mtg) {
        setSheetTitle(mtg.title);
        setSheetMeetingType(mtg.meetingType);
        setSheetDate(mtg.date);
        setSheetTime(mtg.time || '10:00');
        setSheetLocation(mtg.location);
        setSheetChairperson(mtg.chairperson);
        setSheetAgendaTopics(mtg.agendaItems.map((a) => a.topic).join('\n'));
        setSheetNotes(mtg.summary || '');
      }
    }
  }, [sheetMode, sheetSelectedId, meetings]);

  const sheetListedMembers = useMemo(() => {
    if (sheetMemberScope === 'active') {
      return members.filter((m) => !m.deletedAt && m.status === 'Active');
    }
    return members.filter((m) => !m.deletedAt);
  }, [members, sheetMemberScope]);

  // Editor State
  const [title, setTitle] = useState('');
  const [meetingType, setMeetingType] = useState<MeetingType>('General Assembly');
  const [status, setStatus] = useState<MeetingStatus>('Completed');
  const [date, setDate] = useState(todayIsoDate());
  const [time, setTime] = useState(currentTimeHHmm());
  const [location, setLocation] = useState('Adama Drivers Edir Office Hall');
  const [chairperson, setChairperson] = useState(settings.currentUserName);
  const [summary, setSummary] = useState('');
  const [agendaItems, setAgendaItems] = useState<MeetingAgendaItem[]>([createEmptyAgendaItem()]);
  const [decisions, setDecisions] = useState<string[]>(['']);
  const [actionItems, setActionItems] = useState<MeetingActionItem[]>([createEmptyActionItem()]);
  const [attendeeMap, setAttendeeMap] = useState<Record<string, MeetingAttendee>>({});
  const [attachmentDataUrls, setAttachmentDataUrls] = useState<string[]>([]);
  const [memberSearch, setMemberSearch] = useState('');
  const [attendanceFilter, setAttendanceFilter] = useState<'All' | AttendanceStatus>('All');
  const [isSaving, setIsSaving] = useState(false);

  const openCreateModal = () => {
    setEditingMeeting(null);
    setTitle('');
    setMeetingType('General Assembly');
    setStatus('Completed');
    setDate(todayIsoDate());
    setTime(currentTimeHHmm());
    setLocation('Adama Drivers Edir Office Hall');
    setChairperson(settings.currentUserName);
    setSummary('');
    setAgendaItems([createEmptyAgendaItem()]);
    setDecisions(['']);
    setActionItems([createEmptyActionItem()]);
    const initialMap: Record<string, MeetingAttendee> = {};
    for (const m of activeMembers) {
      initialMap[m.id] = {memberId: m.id, status: 'Absent'};
    }
    setAttendeeMap(initialMap);
    setAttachmentDataUrls([]);
    setMemberSearch('');
    setAttendanceFilter('All');
    setShowEditorModal(true);
  };

  const openEditModal = (mtg: AdaMeeting) => {
    setEditingMeeting(mtg);
    setTitle(mtg.title);
    setMeetingType(mtg.meetingType);
    setStatus(mtg.status);
    setDate(mtg.date);
    setTime(mtg.time ?? '');
    setLocation(mtg.location);
    setChairperson(mtg.chairperson);
    setSummary(mtg.summary);
    setAgendaItems(
      mtg.agendaItems.length > 0 ? mtg.agendaItems.map((a) => ({...a})) : [createEmptyAgendaItem()]
    );
    setDecisions(mtg.decisions.length > 0 ? [...mtg.decisions] : ['']);
    setActionItems(
      mtg.actionItems.length > 0 ? mtg.actionItems.map((a) => ({...a})) : [createEmptyActionItem()]
    );
    const map: Record<string, MeetingAttendee> = {};
    for (const m of activeMembers) {
      map[m.id] = {memberId: m.id, status: 'Absent'};
    }
    for (const att of mtg.attendees) {
      map[att.memberId] = {...att};
    }
    setAttendeeMap(map);
    setAttachmentDataUrls([...(mtg.attachmentDataUrls ?? [])]);
    setMemberSearch('');
    setAttendanceFilter('All');
    setShowEditorModal(true);
  };

  const setMemberAttendance = (memberId: string, nextStatus: AttendanceStatus) => {
    setAttendeeMap((prev) => ({
      ...prev,
      [memberId]: {
        memberId,
        status: nextStatus,
        note: prev[memberId]?.note,
      },
    }));
  };

  const setMemberNote = (memberId: string, note: string) => {
    setAttendeeMap((prev) => ({
      ...prev,
      [memberId]: {
        memberId,
        status: prev[memberId]?.status ?? 'Present',
        note,
      },
    }));
  };

  const markAllMembersStatus = (nextStatus: AttendanceStatus) => {
    setAttendeeMap((prev) => {
      const next = {...prev};
      for (const m of activeMembers) {
        next[m.id] = {memberId: m.id, status: nextStatus, note: prev[m.id]?.note};
      }
      return next;
    });
  };

  const filteredPickerMembers = useMemo(() => {
    const q = memberSearch.trim().toLowerCase();
    return activeMembers.filter((m) => {
      const attStatus = attendeeMap[m.id]?.status ?? 'Absent';
      if (attendanceFilter !== 'All' && attStatus !== attendanceFilter) return false;
      if (!q) return true;
      return (
        m.fullName.toLowerCase().includes(q) ||
        m.memberId.toLowerCase().includes(q) ||
        (m.vehiclePlate || '').toLowerCase().includes(q) ||
        (m.phone || '').toLowerCase().includes(q)
      );
    });
  }, [activeMembers, attendeeMap, memberSearch, attendanceFilter]);

  const editorAttendanceCounts = useMemo(() => {
    let present = 0;
    let excused = 0;
    let absent = 0;
    for (const m of activeMembers) {
      const st = attendeeMap[m.id]?.status ?? 'Absent';
      if (st === 'Present') present++;
      else if (st === 'Excused') excused++;
      else absent++;
    }
    const pct = activeMembers.length > 0 ? Math.round((present / activeMembers.length) * 100) : 0;
    return {present, excused, absent, total: activeMembers.length, pct};
  }, [activeMembers, attendeeMap]);

  const handleAttachmentUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    if (files.length === 0) return;
    const urls: string[] = [];
    for (const f of files.slice(0, 6)) {
      const {dataUrl} = await compressImageToDataUrl(f, 1100, 0.78);
      urls.push(dataUrl);
    }
    setAttachmentDataUrls((prev) => [...prev, ...urls]);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    setIsSaving(true);
    try {
      const cleanAgenda = agendaItems
        .filter((a) => a.topic.trim() || a.discussionNotes.trim())
        .map((a) => ({
          ...a,
          topic: a.topic.trim() || 'Discussion Item',
          presenter: a.presenter?.trim() || undefined,
          discussionNotes: a.discussionNotes.trim(),
          decision: a.decision?.trim() || undefined,
        }));
      const cleanDecisions = decisions.map((d) => d.trim()).filter(Boolean);
      const cleanActions = actionItems
        .filter((a) => a.task.trim())
        .map((a) => ({
          ...a,
          task: a.task.trim(),
          assignedTo: a.assignedTo.trim() || 'Office Desk',
          dueDate: a.dueDate || undefined,
        }));
      const attendeesList: MeetingAttendee[] = activeMembers.map((m) => {
        const cur = attendeeMap[m.id];
        return {
          memberId: m.id,
          status: cur?.status ?? 'Absent',
          note: cur?.note?.trim() || undefined,
        };
      });

      const refCode =
        editingMeeting?.refCode ||
        nextSequentialCode(
          `MTG-${date.slice(0, 4)}-`,
          meetings.map((m) => m.refCode),
          4
        );

      const saved: AdaMeeting = {
        id: editingMeeting?.id ?? createId('mtg'),
        refCode,
        title: title.trim(),
        meetingType,
        date,
        time: time || undefined,
        location: location.trim() || 'Adama Office',
        chairperson: chairperson.trim() || settings.currentUserName,
        status,
        summary: summary.trim(),
        agendaItems: cleanAgenda,
        decisions: cleanDecisions,
        actionItems: cleanActions,
        attendees: attendeesList,
        attachmentDataUrls: attachmentDataUrls.length > 0 ? attachmentDataUrls : undefined,
        recordedBy: editingMeeting?.recordedBy ?? settings.currentUserName,
        createdAt: editingMeeting?.createdAt ?? new Date().toISOString(),
      };

      await onSaveMeeting(saved, Boolean(editingMeeting));
      setShowEditorModal(false);
    } finally {
      setIsSaving(false);
    }
  };

  const handleToggleActionItem = async (mtg: AdaMeeting, actionId: string) => {
    const updated: AdaMeeting = {
      ...mtg,
      actionItems: mtg.actionItems.map((act) =>
        act.id === actionId ? {...act, done: !act.done} : act
      ),
    };
    await onSaveMeeting(updated, true);
    if (viewingMeeting?.id === mtg.id) {
      setViewingMeeting(updated);
    }
  };

  const filteredMeetings = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return meetings
      .filter((m) => {
        if (typeFilter !== 'All' && m.meetingType !== typeFilter) return false;
        if (!q) return true;
        return (
          m.title.toLowerCase().includes(q) ||
          m.refCode.toLowerCase().includes(q) ||
          m.summary.toLowerCase().includes(q) ||
          m.location.toLowerCase().includes(q) ||
          m.agendaItems.some(
            (a) =>
              a.topic.toLowerCase().includes(q) ||
              a.discussionNotes.toLowerCase().includes(q)
          )
        );
      })
      .sort((a, b) => compareDateAndTimeDesc(a.date, a.time, b.date, b.time));
  }, [meetings, typeFilter, searchQuery]);

  const kpis = useMemo(() => {
    const completed = meetings.filter((m) => m.status === 'Completed');
    const openActions = meetings.reduce(
      (sum, m) => sum + m.actionItems.filter((a) => !a.done).length,
      0
    );
    const totalPresent = completed.reduce(
      (sum, m) => sum + m.attendees.filter((a) => a.status === 'Present').length,
      0
    );
    const totalSlots = completed.reduce((sum, m) => sum + Math.max(1, m.attendees.length), 0);
    const avgPct = totalSlots > 0 ? Math.round((totalPresent / totalSlots) * 100) : 0;
    return {total: meetings.length, completed: completed.length, openActions, avgPct};
  }, [meetings]);

  const handleExportCsv = () => {
    downloadCsv(
      `ada-group-discussions-${todayIsoDate()}.csv`,
      [
        'Ref Code',
        'Date',
        'Time',
        'Title',
        'Type',
        'Location',
        'Chairperson',
        'Status',
        'Present Members',
        'Excused Members',
        'Absent Members',
        'Agenda Topics',
        'Decisions',
      ],
      filteredMeetings.map((m) => {
        const presentNames = m.attendees
          .filter((a) => a.status === 'Present')
          .map((a) => memberMap.get(a.memberId)?.fullName ?? a.memberId)
          .join('; ');
        const excusedCount = m.attendees.filter((a) => a.status === 'Excused').length;
        const absentCount = m.attendees.filter((a) => a.status === 'Absent').length;
        return [
          m.refCode,
          m.date,
          m.time ?? '',
          m.title,
          m.meetingType,
          m.location,
          m.chairperson,
          m.status,
          presentNames,
          excusedCount,
          absentCount,
          m.agendaItems.map((a) => a.topic).join('; '),
          m.decisions.join('; '),
        ];
      })
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            {translate(lang, 'meetingsNav')}
          </h1>
          <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
            Record association group discussions, detailed agenda items, decisions, follow-ups, and exact member attendance
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setShowPrintSheetModal(true)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#034EA2]/40 bg-[#EFF6FF] px-3.5 py-2 text-xs font-semibold text-[#0B2C5D] hover:bg-[#DBEAFE] dark:border-sky-800 dark:bg-sky-950/40 dark:text-sky-200"
          >
            <Printer className="h-3.5 w-3.5" />
            {translate(lang, 'printSignInSheetBtn')}
          </button>
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
          >
            <Download className="h-3.5 w-3.5" />
            {translate(lang, 'exportCsv')}
          </button>
          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#0B2C5D] px-4 py-2 text-xs font-semibold text-white hover:bg-[#034EA2] dark:bg-[#034EA2]"
          >
            <Plus className="h-3.5 w-3.5 text-amber-300" />
            New Group Discussion
          </button>
        </div>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="ada-surface rounded-xl border p-4">
          <span className="text-xs text-slate-500 dark:text-slate-400">Total Discussions</span>
          <p className="mt-1 font-mono text-xl font-bold text-slate-900 dark:text-slate-100">
            {kpis.total}
          </p>
        </div>
        <div className="ada-surface rounded-xl border p-4">
          <span className="text-xs text-slate-500 dark:text-slate-400">Completed Sessions</span>
          <p className="mt-1 font-mono text-xl font-bold text-emerald-700 dark:text-emerald-400">
            {kpis.completed}
          </p>
        </div>
        <div className="ada-surface rounded-xl border p-4">
          <span className="text-xs text-slate-500 dark:text-slate-400">Open Action Items</span>
          <p className="mt-1 font-mono text-xl font-bold text-amber-700 dark:text-amber-400">
            {kpis.openActions}
          </p>
        </div>
        <div className="ada-surface rounded-xl border p-4">
          <span className="text-xs text-slate-500 dark:text-slate-400">Average Attendance</span>
          <p className="mt-1 font-mono text-xl font-bold text-[#034EA2] dark:text-sky-400">
            {kpis.avgPct}%
          </p>
        </div>
      </div>

      {/* Filters */}
      <div className="ada-surface flex flex-col gap-3 rounded-xl border p-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="relative flex-1 max-w-md">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search discussion title, topic, decisions, location..."
            className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-xs text-slate-900 placeholder:text-slate-400 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
          />
        </div>

        <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-200/70 p-1 dark:bg-slate-800">
          {(['All', ...MEETING_TYPES] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTypeFilter(t)}
              className={`rounded-md px-2.5 py-1 text-[11px] font-medium transition-colors whitespace-nowrap ${
                typeFilter === t
                  ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-slate-100'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400'
              }`}
            >
              {t}
            </button>
          ))}
        </div>
      </div>

      {/* Discussions Cards List */}
      <div className="space-y-4">
        {filteredMeetings.length === 0 ? (
          <div className="ada-surface rounded-xl border px-6 py-12 text-center text-xs text-slate-500">
            No group discussions match your filter. Click "New Group Discussion" to record one.
          </div>
        ) : (
          filteredMeetings.map((mtg) => {
            const presentCount = mtg.attendees.filter((a) => a.status === 'Present').length;
            const excusedCount = mtg.attendees.filter((a) => a.status === 'Excused').length;
            const absentCount = mtg.attendees.filter((a) => a.status === 'Absent').length;
            const openTasks = mtg.actionItems.filter((a) => !a.done).length;

            return (
              <div
                key={mtg.id}
                className="ada-surface rounded-xl border p-5 transition-colors hover:border-[#034EA2]/40"
              >
                <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
                  <div className="space-y-1.5 min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2 text-[11px]">
                      <span className="rounded bg-[#EFF6FF] px-2 py-0.5 font-mono font-bold text-[#034EA2] dark:bg-sky-950/60 dark:text-sky-300">
                        {mtg.refCode}
                      </span>
                      <span className="rounded border border-slate-300 px-2 py-0.5 font-medium text-slate-700 dark:border-slate-700 dark:text-slate-300">
                        {mtg.meetingType}
                      </span>
                      <StatusText
                        label={mtg.status}
                        tone={
                          mtg.status === 'Completed'
                            ? 'success'
                            : mtg.status === 'Scheduled'
                              ? 'warning'
                              : 'danger'
                        }
                      />
                    </div>
                    <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                      {mtg.title}
                    </h2>
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600 dark:text-slate-400">
                      <span className="inline-flex items-center gap-1 font-mono">
                        <CalendarClock className="h-3.5 w-3.5 text-[#034EA2] dark:text-sky-400" />
                        {formatDate(mtg.date)}
                        {mtg.time ? ` · ${formatTime12h(mtg.time)}` : ''}
                        {showEc && mtg.date ? ` (${formatEthiopianDate(mtg.date, lang)})` : ''}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="h-3.5 w-3.5" />
                        {mtg.location}
                      </span>
                      <span>Chair: {mtg.chairperson}</span>
                    </div>
                    {mtg.summary && (
                      <p className="pt-1 text-xs leading-relaxed text-slate-700 dark:text-slate-300">
                        {mtg.summary}
                      </p>
                    )}

                    {/* Quick Preview Chips */}
                    <div className="flex flex-wrap items-center gap-3 pt-2 text-[11px]">
                      <span className="inline-flex items-center gap-1.5 rounded-md bg-emerald-50 px-2.5 py-1 font-semibold text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300">
                        <Users className="h-3.5 w-3.5" />
                        {presentCount} Came ({excusedCount} Excused · {absentCount} Absent)
                      </span>
                      <span className="inline-flex items-center gap-1.5 rounded-md bg-slate-100 px-2.5 py-1 font-medium text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                        <FileText className="h-3.5 w-3.5" />
                        {mtg.agendaItems.length} Agenda Item{mtg.agendaItems.length === 1 ? '' : 's'} ·{' '}
                        {mtg.decisions.length} Decision{mtg.decisions.length === 1 ? '' : 's'}
                      </span>
                      {mtg.actionItems.length > 0 && (
                        <span className="rounded-md bg-amber-50 px-2.5 py-1 font-medium text-amber-800 dark:bg-amber-950/40 dark:text-amber-300">
                          {openTasks} Open / {mtg.actionItems.length} Tasks
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => setViewingMeeting(mtg)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                    >
                      <Eye className="h-3.5 w-3.5 text-[#034EA2] dark:text-sky-400" />
                      Minutes &amp; Roll
                    </button>
                    <button
                      type="button"
                      onClick={() => openEditModal(mtg)}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#0B2C5D] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#034EA2] dark:bg-[#034EA2]"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                      Edit
                    </button>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Create / Edit Rich Discussion & Attendance Modal */}
      <ModalShell
        isOpen={showEditorModal}
        title={editingMeeting ? `Edit Discussion · ${editingMeeting.refCode}` : 'New Group Discussion & Attendance'}
        subtitle="Record topics, discussions, resolutions, tasks, and select which members attended"
        onClose={() => setShowEditorModal(false)}
        closeLabel={translate(lang, 'close')}
        maxWidthClass="max-w-4xl"
      >
        <form onSubmit={handleSave} className="space-y-6">
          {/* Basic Meeting Header */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Discussion / Meeting Title *
              </label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Monthly Edir Meeting, Djibouti Corridor Safety & Arrears Review"
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Discussion Type
              </label>
              <select
                value={meetingType}
                onChange={(e) => setMeetingType(e.target.value as MeetingType)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              >
                {MEETING_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                {translate(lang, 'status')}
              </label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as MeetingStatus)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              >
                <option value="Completed">Completed</option>
                <option value="Scheduled">Scheduled</option>
                <option value="Cancelled">Cancelled</option>
              </select>
            </div>

            <div className="sm:col-span-2">
              <OccurredAtPicker
                label={translate(lang, 'whenDidThisHappen')}
                date={date}
                time={time}
                onChangeDate={setDate}
                onChangeTime={setTime}
                showTime
                required
                defaultCalendar={defaultCal}
                language={lang}
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Location / Venue
              </label>
              <input
                type="text"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Chairperson / Facilitator
              </label>
              <input
                type="text"
                value={chairperson}
                onChange={(e) => setChairperson(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Executive Summary / General Notes
              </label>
              <textarea
                rows={3}
                value={summary}
                onChange={(e) => setSummary(e.target.value)}
                placeholder="Overall summary of what was discussed and agreed in this meeting..."
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white p-2.5 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>
          </div>

          {/* Agenda & Discussion Items */}
          <section className="space-y-3 border-t border-slate-200 pt-4 dark:border-slate-800">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-xs font-bold uppercase tracking-wide text-[#034EA2] dark:text-sky-400">
                  Agenda Topics &amp; Detailed Discussions ({agendaItems.length})
                </h3>
                <p className="text-[11px] text-slate-500">
                  Add as many discussion points, presenters, notes, and outcomes as needed
                </p>
              </div>
              <button
                type="button"
                onClick={() => setAgendaItems((prev) => [...prev, createEmptyAgendaItem()])}
                className="inline-flex items-center gap-1 rounded-lg border border-[#034EA2]/40 bg-[#EFF6FF] px-3 py-1.5 text-xs font-semibold text-[#0B2C5D] hover:bg-[#DBEAFE] dark:border-sky-800 dark:bg-sky-950/50 dark:text-sky-300"
              >
                <Plus className="h-3.5 w-3.5" />
                Add Topic
              </button>
            </div>

            <div className="space-y-3">
              {agendaItems.map((item, idx) => (
                <div
                  key={item.id}
                  className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 space-y-2.5 dark:border-slate-800 dark:bg-slate-950/60"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-[11px] font-bold text-slate-600 dark:text-slate-400">
                      Topic #{idx + 1}
                    </span>
                    {agendaItems.length > 1 && (
                      <button
                        type="button"
                        onClick={() =>
                          setAgendaItems((prev) => prev.filter((a) => a.id !== item.id))
                        }
                        className="inline-flex items-center gap-1 text-[11px] text-red-600 hover:underline dark:text-red-400"
                      >
                        <Trash2 className="h-3 w-3" />
                        Remove
                      </button>
                    )}
                  </div>
                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                    <div className="sm:col-span-2">
                      <input
                        type="text"
                        value={item.topic}
                        onChange={(e) =>
                          setAgendaItems((prev) =>
                            prev.map((a) => (a.id === item.id ? {...a, topic: e.target.value} : a))
                          )
                        }
                        placeholder="Topic title (e.g. Monthly Edir Rate Increase / Route Safety)"
                        className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                      />
                    </div>
                    <div>
                      <input
                        type="text"
                        value={item.presenter ?? ''}
                        onChange={(e) =>
                          setAgendaItems((prev) =>
                            prev.map((a) =>
                              a.id === item.id ? {...a, presenter: e.target.value} : a
                            )
                          )
                        }
                        placeholder="Presenter / Raised by"
                        className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                      />
                    </div>
                  </div>
                  <textarea
                    rows={2}
                    value={item.discussionNotes}
                    onChange={(e) =>
                      setAgendaItems((prev) =>
                        prev.map((a) =>
                          a.id === item.id ? {...a, discussionNotes: e.target.value} : a
                        )
                      )
                    }
                    placeholder="Detailed discussion notes, member opinions raised, arguments, figures..."
                    className="w-full rounded-lg border border-slate-300 bg-white p-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                  />
                  <input
                    type="text"
                    value={item.decision ?? ''}
                    onChange={(e) =>
                      setAgendaItems((prev) =>
                        prev.map((a) => (a.id === item.id ? {...a, decision: e.target.value} : a))
                      )
                    }
                    placeholder="Conclusion / decision for this topic (optional)"
                    className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                  />
                </div>
              ))}
            </div>
          </section>

          {/* Key Decisions + Action Items */}
          <div className="grid grid-cols-1 gap-4 border-t border-slate-200 pt-4 sm:grid-cols-2 dark:border-slate-800">
            <section className="space-y-2.5">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-bold uppercase tracking-wide text-slate-700 dark:text-slate-300">
                  Key Decisions / Resolutions
                </h3>
                <button
                  type="button"
                  onClick={() => setDecisions((prev) => [...prev, ''])}
                  className="inline-flex items-center gap-1 rounded border border-slate-300 bg-white px-2 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                >
                  <Plus className="h-3 w-3" />
                  Add Decision
                </button>
              </div>
              {decisions.map((dec, idx) => (
                <div key={idx} className="flex items-center gap-1.5">
                  <input
                    type="text"
                    value={dec}
                    onChange={(e) =>
                      setDecisions((prev) => prev.map((d, i) => (i === idx ? e.target.value : d)))
                    }
                    placeholder={`Resolution #${idx + 1}`}
                    className="flex-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                  />
                  {decisions.length > 1 && (
                    <button
                      type="button"
                      onClick={() => setDecisions((prev) => prev.filter((_, i) => i !== idx))}
                      className="rounded p-1.5 text-red-600 hover:bg-red-50 dark:text-red-400"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              ))}
            </section>

            <section className="space-y-2.5">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-bold uppercase tracking-wide text-slate-700 dark:text-slate-300">
                  Follow-up Action Items
                </h3>
                <button
                  type="button"
                  onClick={() => setActionItems((prev) => [...prev, createEmptyActionItem()])}
                  className="inline-flex items-center gap-1 rounded border border-slate-300 bg-white px-2 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                >
                  <Plus className="h-3 w-3" />
                  Add Task
                </button>
              </div>
              {actionItems.map((act) => (
                <div
                  key={act.id}
                  className="rounded-lg border border-slate-200 bg-slate-50/70 p-2.5 space-y-1.5 dark:border-slate-800 dark:bg-slate-950/60"
                >
                  <div className="flex items-center gap-1.5">
                    <input
                      type="checkbox"
                      checked={act.done}
                      onChange={(e) =>
                        setActionItems((prev) =>
                          prev.map((a) => (a.id === act.id ? {...a, done: e.target.checked} : a))
                        )
                      }
                      className="h-3.5 w-3.5 rounded"
                    />
                    <input
                      type="text"
                      value={act.task}
                      onChange={(e) =>
                        setActionItems((prev) =>
                          prev.map((a) => (a.id === act.id ? {...a, task: e.target.value} : a))
                        )
                      }
                      placeholder="Follow-up action item..."
                      className="flex-1 rounded border border-slate-300 bg-white px-2 py-1 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                    />
                    {actionItems.length > 1 && (
                      <button
                        type="button"
                        onClick={() =>
                          setActionItems((prev) => prev.filter((a) => a.id !== act.id))
                        }
                        className="text-red-600 dark:text-red-400"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="text"
                      value={act.assignedTo}
                      onChange={(e) =>
                        setActionItems((prev) =>
                          prev.map((a) =>
                            a.id === act.id ? {...a, assignedTo: e.target.value} : a
                          )
                        )
                      }
                      placeholder="Assigned to (role/name)"
                      className="rounded border border-slate-300 bg-white px-2 py-1 text-[11px] text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                    />
                    <input
                      type="date"
                      value={act.dueDate ?? ''}
                      onChange={(e) =>
                        setActionItems((prev) =>
                          prev.map((a) => (a.id === act.id ? {...a, dueDate: e.target.value} : a))
                        )
                      }
                      className="rounded border border-slate-300 bg-white px-2 py-1 font-mono text-[11px] text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                    />
                  </div>
                </div>
              ))}
            </section>
          </div>

          {/* Member Attendance Picker ("select which members did come") */}
          <section className="space-y-3 border-t border-slate-200 pt-4 dark:border-slate-800">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-xs font-bold uppercase tracking-wide text-[#034EA2] dark:text-sky-400">
                  Member Attendance Roll — Select Who Came ({editorAttendanceCounts.present} /{' '}
                  {editorAttendanceCounts.total} · {editorAttendanceCounts.pct}%)
                </h3>
                <p className="text-[11px] text-slate-500">
                  {editorAttendanceCounts.present} Present · {editorAttendanceCounts.excused} Excused ·{' '}
                  {editorAttendanceCounts.absent} Absent
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => markAllMembersStatus('Present')}
                  className="rounded-md border border-emerald-300 bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-800 hover:bg-emerald-100 dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300"
                >
                  Mark All Present
                </button>
                <button
                  type="button"
                  onClick={() => markAllMembersStatus('Absent')}
                  className="rounded-md border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                >
                  Reset All Absent
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="relative flex-1 min-w-[200px]">
                <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={memberSearch}
                  onChange={(e) => setMemberSearch(e.target.value)}
                  placeholder="Filter members by name, ID, or plate..."
                  className="w-full rounded-lg border border-slate-300 bg-white py-1.5 pl-8 pr-3 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                />
              </div>
              <div className="inline-flex rounded-lg bg-slate-100 p-0.5 text-[11px] dark:bg-slate-800">
                {(['All', 'Present', 'Excused', 'Absent'] as const).map((f) => (
                  <button
                    key={f}
                    type="button"
                    onClick={() => setAttendanceFilter(f)}
                    className={`rounded-md px-2.5 py-1 font-medium ${
                      attendanceFilter === f
                        ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-slate-100'
                        : 'text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    {f}
                  </button>
                ))}
              </div>
            </div>

            <div className="max-h-72 overflow-y-auto rounded-xl border border-slate-200 divide-y divide-slate-200 dark:border-slate-800 dark:divide-slate-800">
              {filteredPickerMembers.map((m) => {
                const entry = attendeeMap[m.id] ?? {memberId: m.id, status: 'Absent'};
                return (
                  <div
                    key={m.id}
                    className={`flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-xs ${
                      entry.status === 'Present'
                        ? 'bg-emerald-50/50 dark:bg-emerald-950/20'
                        : ''
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() =>
                        setMemberAttendance(
                          m.id,
                          entry.status === 'Present' ? 'Absent' : 'Present'
                        )
                      }
                      className="flex items-center gap-2.5 text-left min-w-0 flex-1"
                    >
                      {entry.status === 'Present' ? (
                        <CheckSquare className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                      ) : (
                        <Square className="h-4 w-4 shrink-0 text-slate-400" />
                      )}
                      <div className="min-w-0">
                        <span className="font-semibold text-slate-900 dark:text-slate-100">
                          {m.fullName}
                        </span>
                        <span className="ml-2 font-mono text-[11px] text-slate-500">
                          {m.memberId}
                          {m.vehiclePlate ? ` · ${m.vehiclePlate}` : ''}
                        </span>
                      </div>
                    </button>

                    <div className="flex flex-wrap items-center gap-1.5">
                      <input
                        type="text"
                        value={entry.note ?? ''}
                        onChange={(e) => setMemberNote(m.id, e.target.value)}
                        placeholder="Note (e.g. On trip)"
                        className="w-32 rounded border border-slate-300 bg-white px-2 py-1 text-[11px] text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                      />
                      <div className="inline-flex rounded-md border border-slate-300 bg-white p-0.5 text-[10px] font-semibold dark:border-slate-700 dark:bg-slate-950">
                        {(['Present', 'Excused', 'Absent'] as const).map((st) => (
                          <button
                            key={st}
                            type="button"
                            onClick={() => setMemberAttendance(m.id, st)}
                            className={`rounded px-2 py-0.5 transition-colors ${
                              entry.status === st
                                ? st === 'Present'
                                  ? 'bg-emerald-600 text-white'
                                  : st === 'Excused'
                                    ? 'bg-amber-500 text-white'
                                    : 'bg-red-600 text-white'
                                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400'
                            }`}
                          >
                            {st}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Attachments */}
          <section className="space-y-2 border-t border-slate-200 pt-4 dark:border-slate-800">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                Signed Attendance Sheet / Photos ({attachmentDataUrls.length})
              </span>
              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200">
                <Upload className="h-3.5 w-3.5" />
                Attach Images
                <input
                  type="file"
                  accept="image/*"
                  multiple
                  onChange={handleAttachmentUpload}
                  className="hidden"
                />
              </label>
            </div>
            {attachmentDataUrls.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {attachmentDataUrls.map((url, idx) => (
                  <div key={idx} className="relative">
                    <img
                      src={url}
                      alt={`Attachment ${idx + 1}`}
                      className="h-16 w-24 rounded-lg border border-slate-200 object-cover dark:border-slate-700"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setAttachmentDataUrls((prev) => prev.filter((_, i) => i !== idx))
                      }
                      className="absolute -right-1.5 -top-1.5 rounded-full bg-red-600 px-1.5 text-[10px] font-bold text-white"
                    >
                      ×
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>

          <div className="flex justify-end gap-2 border-t border-slate-200 pt-4 dark:border-slate-800">
            <button
              type="button"
              onClick={() => setShowEditorModal(false)}
              className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              {translate(lang, 'cancel')}
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className="rounded-lg bg-[#0B2C5D] px-5 py-2 text-xs font-semibold text-white hover:bg-[#034EA2] disabled:opacity-60 dark:bg-[#034EA2]"
            >
              {isSaving ? translate(lang, 'savingLabel') : translate(lang, 'save')}
            </button>
          </div>
        </form>
      </ModalShell>

      {/* View & Print Minutes + Attendance Roll Modal */}
      {viewingMeeting && (
        <ModalShell
          isOpen={Boolean(viewingMeeting)}
          title={`${viewingMeeting.refCode} · ${viewingMeeting.title}`}
          subtitle={`${formatDate(viewingMeeting.date)}${viewingMeeting.time ? ` · ${formatTime12h(viewingMeeting.time)}` : ''}${showEc ? ` · ${formatEthiopianDate(viewingMeeting.date, lang)}` : ''}`}
          onClose={() => setViewingMeeting(null)}
          closeLabel={translate(lang, 'close')}
          maxWidthClass="max-w-4xl"
        >
          <div className="space-y-6">
            <div className="no-print flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3 dark:border-slate-800">
              <div className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-400">
                <img
                  src={settings.logoDataUrl || ASSOCIATION_LOGO_PATH}
                  alt={settings.associationName}
                  className="h-8 w-8 rounded-full border border-[#034EA2] object-cover"
                />
                <span className="font-semibold text-slate-900 dark:text-slate-100">
                  {settings.associationName}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const target = viewingMeeting;
                    setViewingMeeting(null);
                    openEditModal(target);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                >
                  <Pencil className="h-3.5 w-3.5" />
                  Edit Minutes
                </button>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#0B2C5D] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#034EA2] dark:bg-[#034EA2]"
                >
                  <Printer className="h-3.5 w-3.5 text-amber-300" />
                  Print Minutes
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4 text-xs sm:grid-cols-3 dark:border-slate-800 dark:bg-slate-950/50">
              <div>
                <p className="text-[10px] uppercase text-slate-500">Meeting Type &amp; Status</p>
                <p className="font-semibold">
                  {viewingMeeting.meetingType} · {viewingMeeting.status}
                </p>
              </div>
              <div>
                <p className="text-[10px] uppercase text-slate-500">Venue</p>
                <p className="font-semibold">{viewingMeeting.location}</p>
              </div>
              <div>
                <p className="text-[10px] uppercase text-slate-500">Chairperson</p>
                <p className="font-semibold">{viewingMeeting.chairperson}</p>
              </div>
            </div>

            {viewingMeeting.summary && (
              <div>
                <h4 className="text-xs font-bold uppercase tracking-wide text-slate-500">
                  Executive Summary
                </h4>
                <p className="mt-1 text-xs leading-relaxed text-slate-800 dark:text-slate-200">
                  {viewingMeeting.summary}
                </p>
              </div>
            )}

            {viewingMeeting.agendaItems.length > 0 && (
              <div className="space-y-2.5">
                <h4 className="text-xs font-bold uppercase tracking-wide text-[#034EA2] dark:text-sky-400">
                  Agenda &amp; Discussion Points
                </h4>
                {viewingMeeting.agendaItems.map((a, idx) => (
                  <div
                    key={a.id}
                    className="rounded-lg border border-slate-200 p-3 text-xs dark:border-slate-800"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-bold text-slate-900 dark:text-slate-100">
                        {idx + 1}. {a.topic}
                      </span>
                      {a.presenter && (
                        <span className="text-[11px] text-slate-500">
                          Presenter: {a.presenter}
                        </span>
                      )}
                    </div>
                    {a.discussionNotes && (
                      <p className="mt-1 text-slate-700 dark:text-slate-300 leading-relaxed">
                        {a.discussionNotes}
                      </p>
                    )}
                    {a.decision && (
                      <p className="mt-1.5 rounded bg-emerald-50 px-2.5 py-1 text-[11px] font-medium text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300">
                        Outcome: {a.decision}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            )}

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              {viewingMeeting.decisions.length > 0 && (
                <div className="rounded-lg border border-slate-200 p-3.5 text-xs dark:border-slate-800">
                  <h4 className="mb-2 font-bold uppercase tracking-wide text-slate-600 dark:text-slate-400">
                    Key Decisions
                  </h4>
                  <ul className="list-disc space-y-1 pl-4 text-slate-800 dark:text-slate-200">
                    {viewingMeeting.decisions.map((d, i) => (
                      <li key={i}>{d}</li>
                    ))}
                  </ul>
                </div>
              )}

              {viewingMeeting.actionItems.length > 0 && (
                <div className="rounded-lg border border-slate-200 p-3.5 text-xs dark:border-slate-800">
                  <h4 className="mb-2 font-bold uppercase tracking-wide text-slate-600 dark:text-slate-400">
                    Action Items
                  </h4>
                  <ul className="space-y-2">
                    {viewingMeeting.actionItems.map((act) => (
                      <li key={act.id} className="flex items-start gap-2">
                        <button
                          type="button"
                          onClick={() => handleToggleActionItem(viewingMeeting, act.id)}
                          className={`mt-0.5 inline-flex h-4 w-4 shrink-0 items-center justify-center rounded border ${
                            act.done
                              ? 'border-emerald-600 bg-emerald-600 text-white'
                              : 'border-slate-400 bg-white dark:bg-slate-900'
                          }`}
                        >
                          {act.done && <Check className="h-3 w-3" />}
                        </button>
                        <div className={act.done ? 'line-through text-slate-400' : ''}>
                          <p className="font-medium">{act.task}</p>
                          <p className="text-[11px] text-slate-500">
                            {act.assignedTo}
                            {act.dueDate ? ` · Due ${formatDate(act.dueDate)}` : ''}
                          </p>
                        </div>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>

            {/* Attendance Roll */}
            <div>
              <h4 className="mb-2 text-xs font-bold uppercase tracking-wide text-[#034EA2] dark:text-sky-400">
                Attendance Roll (
                {viewingMeeting.attendees.filter((a) => a.status === 'Present').length} Present ·{' '}
                {viewingMeeting.attendees.filter((a) => a.status === 'Excused').length} Excused ·{' '}
                {viewingMeeting.attendees.filter((a) => a.status === 'Absent').length} Absent)
              </h4>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {viewingMeeting.attendees.map((att) => {
                  const m = memberMap.get(att.memberId);
                  const cls =
                    att.status === 'Present'
                      ? 'border-emerald-200 bg-emerald-50/70 dark:border-emerald-900/50 dark:bg-emerald-950/20'
                      : att.status === 'Excused'
                        ? 'border-amber-200 bg-amber-50/70 dark:border-amber-900/50 dark:bg-amber-950/20'
                        : 'border-slate-200 bg-slate-50/70 dark:border-slate-800 dark:bg-slate-950/40';
                  return (
                    <div
                      key={att.memberId}
                      className={`flex items-center justify-between gap-2 rounded-lg border px-3 py-2 text-xs ${cls}`}
                    >
                      <div className="min-w-0">
                        <p className="truncate font-semibold text-slate-900 dark:text-slate-100">
                          {m?.fullName ?? att.memberId}
                        </p>
                        <p className="font-mono text-[10px] text-slate-500">
                          {m?.memberId ?? '—'}
                          {att.note ? ` · ${att.note}` : ''}
                        </p>
                      </div>
                      <StatusText
                        label={att.status}
                        tone={
                          att.status === 'Present'
                            ? 'success'
                            : att.status === 'Excused'
                              ? 'warning'
                              : 'danger'
                        }
                      />
                    </div>
                  );
                })}
              </div>
            </div>

            {viewingMeeting.attachmentDataUrls && viewingMeeting.attachmentDataUrls.length > 0 && (
              <div>
                <h4 className="mb-2 text-xs font-bold uppercase tracking-wide text-slate-500">
                  Attached Attendance Sheets / Photos
                </h4>
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                  {viewingMeeting.attachmentDataUrls.map((url, idx) => (
                    <img
                      key={idx}
                      src={url}
                      alt={`Meeting sheet ${idx + 1}`}
                      className="max-h-48 w-full rounded-lg border border-slate-200 object-contain bg-slate-50 dark:border-slate-700 dark:bg-slate-950"
                    />
                  ))}
                </div>
              </div>
            )}

            <div className="flex justify-end gap-2 border-t border-slate-200 pt-3 dark:border-slate-800">
              <button
                type="button"
                onClick={() => {
                  const m = viewingMeeting;
                  setViewingMeeting(null);
                  downloadGroupMinutesHtml(m, members, settings, lang);
                }}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                <Download className="h-3.5 w-3.5 text-[#034EA2]" />
                {translate(lang, 'downloadMinutesHtmlBtn')}
              </button>
            </div>
          </div>
        </ModalShell>
      )}

      {/* Printable Group Discussion & Sign-In Sheet Modal */}
      {showPrintSheetModal && (
        <ModalShell
          isOpen={showPrintSheetModal}
          title={translate(lang, 'printSheetModalTitle')}
          subtitle={translate(lang, 'printSheetModalSubtitle')}
          onClose={() => setShowPrintSheetModal(false)}
          closeLabel={translate(lang, 'close')}
          maxWidthClass="max-w-4xl"
        >
          <div className="space-y-4 text-xs">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 rounded-lg border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-950">
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wide text-slate-500 mb-1.5">
                  {translate(lang, 'sheetModeLabel')}
                </label>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setSheetMode('blank')}
                    className={`flex-1 rounded-lg border px-3 py-2 text-xs font-semibold ${
                      sheetMode === 'blank'
                        ? 'border-[#0B2C5D] bg-[#0B2C5D] text-white dark:border-sky-500 dark:bg-[#034EA2]'
                        : 'border-slate-300 bg-white text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200'
                    }`}
                  >
                    {translate(lang, 'sheetModeBlank')}
                  </button>
                  <button
                    type="button"
                    onClick={() => setSheetMode('existing')}
                    className={`flex-1 rounded-lg border px-3 py-2 text-xs font-semibold ${
                      sheetMode === 'existing'
                        ? 'border-[#0B2C5D] bg-[#0B2C5D] text-white dark:border-sky-500 dark:bg-[#034EA2]'
                        : 'border-slate-300 bg-white text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200'
                    }`}
                  >
                    {translate(lang, 'sheetModeExisting')}
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wide text-slate-500 mb-1.5">
                  {translate(lang, 'printLangLabel')}
                </label>
                <select
                  value={sheetPrintLang}
                  onChange={(e) => setSheetPrintLang(e.target.value as LanguageCode)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-800 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                >
                  {LANGUAGE_OPTIONS.map((opt) => (
                    <option key={opt.code} value={opt.code}>
                      {opt.nativeLabel} ({opt.label})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {sheetMode === 'existing' && (
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  {translate(lang, 'selectSavedDiscussionLabel')}
                </label>
                <select
                  value={sheetSelectedId}
                  onChange={(e) => setSheetSelectedId(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                >
                  <option value="">— Select saved discussion —</option>
                  {meetings.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.refCode} · {m.title} ({formatDate(m.date)})
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  {translate(lang, 'memberScopeLabel')}
                </label>
                <select
                  value={sheetMemberScope}
                  onChange={(e) => setSheetMemberScope(e.target.value as 'active' | 'all')}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                >
                  <option value="active">{translate(lang, 'scopeActiveOnly')}</option>
                  <option value="all">{translate(lang, 'scopeAllDirectory')}</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  {translate(lang, 'extraBlankRowsLabel')}
                </label>
                <select
                  value={sheetExtraRows}
                  onChange={(e) => setSheetExtraRows(Number(e.target.value))}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                >
                  <option value={0}>0 rows</option>
                  <option value={5}>5 rows</option>
                  <option value={10}>10 rows</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                  {translate(lang, 'meetingTitleLabel')}
                </label>
                <input
                  type="text"
                  value={sheetTitle}
                  onChange={(e) => setSheetTitle(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                  {translate(lang, 'meetingTypeLabel')}
                </label>
                <select
                  value={sheetMeetingType}
                  onChange={(e) => setSheetMeetingType(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                >
                  {MEETING_TYPES.map((t) => (
                    <option key={t} value={t}>
                      {translateMeetingType(sheetPrintLang, t)}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                  {translate(lang, 'chairpersonLabel')}
                </label>
                <input
                  type="text"
                  value={sheetChairperson}
                  onChange={(e) => setSheetChairperson(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                  {translate(lang, 'venueLocationLabel')}
                </label>
                <input
                  type="text"
                  value={sheetLocation}
                  onChange={(e) => setSheetLocation(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                  {translate(lang, 'date')} &amp; Time
                </label>
                <div className="flex gap-2 mt-1">
                  <input
                    type="date"
                    value={sheetDate}
                    onChange={(e) => setSheetDate(e.target.value)}
                    className="flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                  />
                  <input
                    type="time"
                    value={sheetTime}
                    onChange={(e) => setSheetTime(e.target.value)}
                    className="w-28 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                  />
                </div>
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                  {translate(lang, 'agendaTopicsInputLabel')}
                </label>
                <textarea
                  rows={3}
                  value={sheetAgendaTopics}
                  onChange={(e) => setSheetAgendaTopics(e.target.value)}
                  placeholder="Monthly dues review&#10;Djibouti corridor safety procedures"
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white p-2.5 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                />
              </div>
            </div>

            <div className="flex items-center justify-between border-t border-slate-200 pt-4 dark:border-slate-800">
              <span className="text-slate-500 font-medium">
                {sheetListedMembers.length} member(s) listed + {sheetExtraRows} walk-in rows
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowPrintSheetModal(false)}
                  className="rounded-lg border border-slate-300 bg-white px-4 py-2 font-semibold text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                >
                  {translate(lang, 'close')}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    downloadGroupAttendanceSheetHtml({
                      refCode: sheetMode === 'existing' ? meetings.find((m) => m.id === sheetSelectedId)?.refCode : undefined,
                      title: sheetTitle || 'Group Discussion & Sign-In Sheet',
                      meetingType: sheetMeetingType,
                      date: sheetDate,
                      time: sheetTime,
                      location: sheetLocation,
                      chairperson: sheetChairperson,
                      agendaTopics: sheetAgendaTopics.split('\n').map((s) => s.trim()).filter(Boolean),
                      notes: sheetNotes,
                      members: sheetListedMembers,
                      extraBlankRows: sheetExtraRows,
                      settings,
                      printLang: sheetPrintLang,
                    });
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#0B2C5D] px-5 py-2 font-semibold text-white hover:bg-[#034EA2] dark:bg-[#034EA2]"
                >
                  <Printer className="h-4 w-4 text-amber-300" />
                  {translate(lang, 'printSheetBtn')}
                </button>
              </div>
            </div>
          </div>
        </ModalShell>
      )}
    </div>
  );
};
