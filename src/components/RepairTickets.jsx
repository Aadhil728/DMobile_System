import React, { useMemo, useState } from 'react';
import { CheckCircle, Clock, FunnelSimple, Money, PencilSimple, Plus, Trash, Wrench } from '@phosphor-icons/react';
import DataTable, { CellCopy, CellProduct, Empty, Panel, RowActions, Td, Tr } from './DataTable';
import { Page, PageHeader, Kpi, KpiGrid } from './Page';
import { FilterSelect, Pagination, ResetButton, SearchBox, Toolbar } from './TableToolbar';
import StatusSelect from './StatusSelect';
import Thumb from './Thumb';
import { money } from '../utils/money';
import { btnPrimary, cx, iconAction, iconActionDanger } from '../ui';

export const REPAIR_FLOW = ['Received', 'Diagnosing', 'Awaiting parts', 'In repair', 'Ready for pickup', 'Completed', 'Collected'];
const day = value => new Date(`${value}T00:00:00`).toLocaleDateString('en-GB', { day: '2-digit', month: 'short' });
const PRIORITY = { urgent: 'text-danger', high: 'text-[#965f00]', normal: 'text-muted' };

export default function RepairTickets({ repairs, onAdd, onEdit, onStatus, onRemove }) {
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('All statuses');
  const [priority, setPriority] = useState('All priorities');
  const [technician, setTechnician] = useState('All technicians');
  const [sort, setSort] = useState('newest');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(5);
  const active = repairs.filter(item => !['Completed', 'Collected'].includes(item.status));
  const filtered = useMemo(() => repairs.filter(item => {
    const haystack = `${item.id} ${item.customer} ${item.phone} ${item.device} ${item.service} ${item.imei}`.toLowerCase();
    return haystack.includes(search.trim().toLowerCase()) && (status === 'All statuses' || item.status === status) && (priority === 'All priorities' || item.priority === priority) && (technician === 'All technicians' || item.technician === technician);
  }).sort((a, b) => sort === 'oldest' ? a.id - b.id : sort === 'due' ? a.due.localeCompare(b.due) : sort === 'fee-high' ? b.fee - a.fee : b.id - a.id), [repairs, search, status, priority, technician, sort]);
  const pageCount = Math.max(1, Math.ceil(filtered.length / pageSize));
  const currentPage = Math.min(page, pageCount);
  const visible = filtered.slice((currentPage - 1) * pageSize, currentPage * pageSize);
  const update = setter => event => { setter(event.target.value); setPage(1); };
  const remove = repair => { if (window.confirm(`Delete repair ticket #REP-${repair.id} for ${repair.customer}?`)) onRemove(repair); };
  const dirty = search || status !== 'All statuses' || priority !== 'All priorities' || technician !== 'All technicians' || sort !== 'newest';
  const reset = () => { setSearch(''); setStatus('All statuses'); setPriority('All priorities'); setTechnician('All technicians'); setSort('newest'); setPage(1); };

  return <Page>
    <PageHeader eyebrow="Service workshop" title="Repair tickets" text="Track every device from check-in and diagnosis to customer collection.">
      <button className={btnPrimary} onClick={onAdd} aria-label="New repair" title="New repair"><Plus weight="bold" /> <span className="max-[720px]:hidden">New repair</span></button>
    </PageHeader>
    <KpiGrid aria-label="Repair summary">
      <Kpi label="Open tickets" value={active.length} note="Currently on the repair bench" icon={<Wrench />} />
      <Kpi label="Ready for pickup" value={repairs.filter(item => item.status === 'Ready for pickup').length} note="Notify customers to collect" icon={<CheckCircle />} />
      <Kpi label="Awaiting parts" value={repairs.filter(item => item.status === 'Awaiting parts').length} note="Parts action required" icon={<Clock />} alert />
      <Kpi label="Open repair value" value={money.format(active.reduce((sum, item) => sum + item.fee, 0))} note="Estimated service fees" icon={<Money />} />
    </KpiGrid>
    <Panel title="Active repair bench" text="Search by ticket, customer, mobile number, device, or IMEI." count={`${filtered.length} tickets`}>
      <DataTable label="Repair tickets" minWidth={1040} cards={visible.length ? <ul className="flex flex-col border-t border-ink/[.08]">{visible.map(repair => <li key={repair.id} className="flex items-center gap-2.5 border-b border-ink/[.07] px-3.5 py-2.5 last:border-b-0">
          <button type="button" onClick={() => onEdit(repair)} className="flex min-w-0 flex-1 items-center gap-2.5 text-left" aria-label={`Edit #REP-${repair.id}`}>
            <Thumb size={38} name={repair.device} />
            <span className="flex min-w-0 flex-col">
              <b className="truncate text-[12px] font-medium leading-[17px]">{repair.device}</b>
              <small className="truncate text-[11px] leading-[15px] text-muted">#REP-{repair.id} · {repair.customer}</small>
              <small className="truncate text-[10px] leading-[14px] text-[#8b8887]">{repair.service} · due {day(repair.due)}</small>
            </span>
          </button>
          <span className="flex shrink-0 flex-col items-end gap-1">
            <StatusSelect value={repair.status} options={REPAIR_FLOW} ariaLabel={`Status for #REP-${repair.id}`} onChange={next => onStatus(repair, next)} />
            <b className="text-[11px] font-medium tabular-nums">{money.format(repair.fee)}</b>
          </span>
          <span className="flex shrink-0 flex-col gap-1">
            <button className={cx(iconAction, '!size-7')} onClick={() => onEdit(repair)} aria-label={`Edit #REP-${repair.id}`} title="Edit"><PencilSimple /></button>
            <button className={cx(iconActionDanger, '!size-7')} onClick={() => remove(repair)} aria-label={`Delete #REP-${repair.id}`} title="Delete"><Trash /></button>
          </span>
        </li>)}</ul> : null} columns={[{ key: 'ticket', label: 'Ticket' }, { key: 'customer', label: 'Customer' }, { key: 'device', label: 'Device & service' }, { key: 'technician', label: 'Technician' }, { key: 'status', label: 'Status' }, { key: 'due', label: 'Due date' }, { key: 'fee', label: 'Fee', align: 'right' }, { key: 'action', label: 'Actions', align: 'right', width: 96 }]}
        toolbar={<Toolbar>
          <SearchBox value={search} onChange={event => { setSearch(event.target.value); setPage(1); }} onClear={() => { setSearch(''); setPage(1); }} placeholder="Search ticket, customer, device or IMEI" />
          <FilterSelect icon={<FunnelSimple />} value={status} onChange={update(setStatus)} aria-label="Filter by status"><option>All statuses</option>{[...new Set(repairs.map(item => item.status))].sort().map(item => <option key={item}>{item}</option>)}</FilterSelect>
          <FilterSelect value={priority} onChange={update(setPriority)} aria-label="Filter by priority"><option>All priorities</option><option>Urgent</option><option>High</option><option>Normal</option></FilterSelect>
          <FilterSelect value={technician} onChange={update(setTechnician)} aria-label="Filter by technician"><option>All technicians</option>{[...new Set(repairs.map(item => item.technician))].sort().map(item => <option key={item}>{item}</option>)}</FilterSelect>
          <FilterSelect value={sort} onChange={update(setSort)} aria-label="Sort repair tickets"><option value="newest">Newest first</option><option value="oldest">Oldest first</option><option value="due">Due soonest</option><option value="fee-high">Highest fee</option></FilterSelect>
          {dirty && <ResetButton onClick={reset} />}
        </Toolbar>}
        footer={<Pagination total={filtered.length} page={currentPage} pageCount={pageCount} pageSize={pageSize} onPage={setPage} onPageSize={size => { setPageSize(size); setPage(1); }} />}
        empty={visible.length === 0 ? <Empty icon={<Wrench size={28} />} title="No repair tickets found" text="Change the filters or create a new repair ticket." /> : null}>
        {visible.map(repair => <Tr key={repair.id}>
          <Td><b className="block whitespace-nowrap text-[11px] font-normal">#REP-{repair.id}</b><small className={cx('block w-max text-[9px] font-bold uppercase tracking-[.06em]', PRIORITY[repair.priority.toLowerCase()])}>{repair.priority}</small></Td>
          <Td><CellCopy title={repair.customer} sub={repair.phone} /></Td>
          <Td><CellProduct><Thumb name={repair.device} /><CellCopy title={repair.device} sub={`${repair.service} · ${repair.imei}`} /></CellProduct></Td>
          <Td>{repair.technician}</Td>
          <Td><StatusSelect value={repair.status} options={REPAIR_FLOW} ariaLabel={`Status for #REP-${repair.id}`} onChange={next => onStatus(repair, next)} /></Td>
          <Td><CellCopy title={day(repair.due)} sub={`Received ${day(repair.received)}`} /></Td>
          <Td right>{money.format(repair.fee)}</Td>
          <Td right><RowActions>
            <button className={iconAction} onClick={() => onEdit(repair)} aria-label={`Edit #REP-${repair.id}`} title="Edit"><PencilSimple /></button>
            <button className={iconActionDanger} onClick={() => remove(repair)} aria-label={`Delete #REP-${repair.id}`} title="Delete"><Trash /></button>
          </RowActions></Td>
        </Tr>)}
      </DataTable>
    </Panel>
  </Page>;
}
