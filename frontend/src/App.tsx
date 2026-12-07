import { useEffect, useMemo, useState, type FormEvent } from 'react'
import {
  Building2,
  ChevronLeft,
  ChevronRight,
  Download,
  Eye,
  FileText,
  Filter,
  Home,
  Menu,
  Search,
  ShieldCheck,
  TriangleAlert,
  Upload,
  Users,
  X,
} from 'lucide-react'

type Page = 'Dashboard' | 'Pessoas' | 'Segurados' | 'Documentos' | 'Acoplador'
type FilterType = 'Nome' | 'CPF' | 'Telefone'

type Person = {
  name: string
  cpf: string
  phone: string
  status: 'Recenseado'
  age: number
  vinculo: string
  category: string
  workplace: string
  date: string
}

const people: Person[] = [
  { name: 'GILDONE JERONIMO DE SOUZA', cpf: '093.381.794-79', phone: '(79) 98831-7947', status: 'Recenseado', age: 35, vinculo: '1 vínculo', category: 'PROF. III-A PFIII-C (30H)', workplace: 'ESCOLA MUNICIPAL JOEL LOPES GALVÃO ENS DE 1º GRAU', date: '09/03/2015' },
  { name: 'DIEGO PEREIRA DA SILVA', cpf: '017.707.544-90', phone: '(79) 99142-5449', status: 'Recenseado', age: 29, vinculo: '1 vínculo', category: 'ASG EFETIVOS PLC', workplace: 'ESCOLA MUNICIPAL JOEL LOPES GALVÃO ENS DE 1º GRAU', date: '19/02/2020' },
  { name: 'ITALO ALVES DE MEDEIROS', cpf: '100.318.454-62', phone: '(79) 99918-4546', status: 'Recenseado', age: 33, vinculo: '1 vínculo', category: 'ASG EFETIVOS PLC', workplace: 'ESCOLA MUNICIPAL JOEL LOPES GALVÃO ENS DE 1º GRAU', date: '09/03/2020' },
  { name: 'MARIA MARGARIDA RIBEIRO DANTAS', cpf: '032.822.164-32', phone: '(79) 98722-1643', status: 'Recenseado', age: 47, vinculo: '1 vínculo', category: 'ASG EFETIVOS PLC', workplace: 'ESCOLA MUNICIPAL JOEL LOPES GALVÃO ENS DE 1º GRAU', date: '09/03/1998' },
  { name: 'ADAISA DANTAS DE MEDEIROS', cpf: '028.464.004-70', phone: '(79) 98164-0047', status: 'Recenseado', age: 51, vinculo: '1 vínculo', category: 'PROF. III-A PFIII-C (30H)', workplace: 'ESCOLA MUNICIPAL JOEL LOPES GALVÃO ENS DE 1º GRAU', date: '14/03/2002' },
  { name: 'ALDENIR FERNANDES DE ARAUJO', cpf: '875.144.944-72', phone: '(79) 99244-9447', status: 'Recenseado', age: 61, vinculo: '1 vínculo', category: 'PROF. III-A PFIII-C (30H)', workplace: 'ESCOLA MUNICIPAL JOEL LOPES GALVÃO ENS DE 1º GRAU', date: '29/02/2000' },
  { name: 'ENDLEIDE FERREIRA DANTAS', cpf: '049.018.034-50', phone: '(79) 98618-0345', status: 'Recenseado', age: 47, vinculo: '1 vínculo', category: 'PROF. III-A PFIII-C (30H)', workplace: 'ESCOLA MUNICIPAL JOEL LOPES GALVÃO ENS DE 1º GRAU', date: '29/04/2015' },
  { name: 'IVANETE DA FONSECA DANTAS', cpf: '012.555.284-41', phone: '(79) 98155-2844', status: 'Recenseado', age: 44, vinculo: '3 vínculos', category: 'PROF. III-A PFIII-C (30H)', workplace: 'ESCOLA MUNICIPAL JOEL LOPES GALVÃO ENS DE 1º GRAU', date: '29/10/2015' },
]

const documents = [
  { name: 'CLEBIA AURELIANA CASSIANO DE MEDEIROS', status: 'Validado', type: 'Outros documentos', attachments: 1, sent: '07/12/2026 09:51', sentBy: 'Sistema', validated: '07/12/2026 09:59' },
  { name: 'CLEBIA AURELIANA CASSIANO DE MEDEIROS', status: 'Validado', type: 'Comprovante de Comparência', attachments: 1, sent: '07/12/2026 09:42', sentBy: 'Sistema', validated: '07/12/2026 09:47' },
  { name: 'CLEBIA AURELIANA CASSIANO DE MEDEIROS', status: 'Validado', type: 'Certidão de Nascimento', attachments: 1, sent: '07/12/2026 09:41', sentBy: 'Sistema', validated: '07/12/2026 09:42' },
  { name: 'CLEBIA AURELIANA CASSIANO DE MEDEIROS', status: 'Validado', type: 'PIS/PASEP/CNIS', attachments: 1, sent: '07/12/2026 09:40', sentBy: 'Sistema', validated: '07/12/2026 09:40' },
  { name: 'CLEBIA AURELIANA CASSIANO DE MEDEIROS', status: 'Validado', type: 'Comprovante de Residência', attachments: 1, sent: '07/12/2026 09:35', sentBy: 'Sistema', validated: '07/12/2026 09:39' },
  { name: 'CLEBIA AURELIANA CASSIANO DE MEDEIROS', status: 'Validado', type: 'CNH · Carteira Nacional de Habilitação', attachments: 2, sent: '07/12/2026 09:27', sentBy: 'Sistema', validated: '07/12/2026 09:39' },
  { name: 'ROSEANE OLIVEIRA DOS SANTOS', status: 'Validado', type: 'Outros documentos', attachments: 1, sent: '04/12/2026 14:38', sentBy: 'Sistema', validated: '04/12/2026 14:39' },
]

function formatSearch(value: string) {
  const digits = value.replace(/\D/g, '').slice(0, 11)
  if (digits.length === 11 && digits[2] === '9') {
    return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7)}`
  }
  if (digits.length === 10) return `(${digits.slice(0, 2)}) ${digits.slice(2, 6)}-${digits.slice(6)}`
  if (digits.length === 11) return `${digits.slice(0, 3)}.${digits.slice(3, 6)}.${digits.slice(6, 9)}-${digits.slice(9)}`
  if (digits.length > 5) return `${digits.slice(0, 3)}.${digits.slice(3, 6)}.${digits.slice(6)}`
  if (digits.length > 3) return `${digits.slice(0, 3)}.${digits.slice(3)}`
  return digits
}

function detectFilter(value: string): FilterType {
  const digits = value.replace(/\D/g, '')
  if (!digits) return 'Nome'
  if (value.includes('(') || (digits.length === 11 && digits[2] === '9')) return 'Telefone'
  if (digits.length > 3) return 'CPF'
  return 'Nome'
}

function Sidebar({ page, setPage, open, setOpen }: { page: Page; setPage: (page: Page) => void; open: boolean; setOpen: (open: boolean) => void }) {
  const nav = [
    { name: 'Dashboard' as Page, icon: Home },
    { name: 'Pessoas' as Page, icon: Users },
    { name: 'Acoplador' as Page, icon: Upload },
    { name: 'Segurados' as Page, icon: Users },
    { name: 'Documentos' as Page, icon: FileText },
  ]
  return (
    <>
      {open && <button aria-label="Fechar menu" className="fixed inset-0 z-40 bg-slate-950/30 md:hidden" onClick={() => setOpen(false)} />}
      <aside className={`fixed inset-y-0 left-0 z-50 flex w-[136px] -translate-x-full flex-col border-r border-slate-200 bg-white transition-transform md:w-[132px] md:translate-x-0 ${open ? 'translate-x-0' : ''}`}>
        <div className="flex h-[72px] items-end px-5 pb-4">
          <div className="leading-none">
            <span className="text-[24px] font-medium tracking-[-0.08em] text-[#596675]">Dota</span>
            <span className="ml-px text-[24px] font-medium tracking-[-0.09em] text-[#c39a55]">l</span>
          </div>
        </div>
        <div className="mx-4 border-t border-slate-100" />
        <nav className="mt-5 px-2">
          <p className="mb-2 px-2 text-[9px] font-bold tracking-[0.12em] text-slate-400">NAVEGAÇÃO</p>
          <div className="space-y-1">
            {nav.map((item) => {
              const Icon = item.icon
              const active = page === item.name
              return (
                <button
                  key={item.name}
                  type="button"
                  onClick={() => { setPage(item.name); setOpen(false) }}
                  className={`relative flex h-9 w-full items-center gap-2.5 px-3 text-left text-[11px] transition ${
                    active ? 'rounded-r-md bg-slate-100 font-bold text-slate-950' : 'text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  {active && <span className="absolute inset-y-1 left-[-8px] w-[3px] rounded-r bg-[#17385d]" />}
                  <Icon size={13} strokeWidth={1.8} className={active ? 'text-slate-800' : 'text-slate-500'} />
                  {item.name}
                </button>
              )
            })}
          </div>
        </nav>
        <div className="mt-auto border-t border-slate-100 px-4 py-3 text-center">
          <p className="text-[7px] leading-3 text-slate-400">© 2026 Dotal Consultoria - Sistema Previdenciário</p>
        </div>
      </aside>
    </>
  )
}

function SearchBox({ placeholder, data, kind, onSelect }: { placeholder: string; data: Person[] | typeof documents; kind: 'people' | 'documents'; onSelect?: (person: Person) => void }) {
  const [query, setQuery] = useState('')
  const [focused, setFocused] = useState(false)
  const filterType = detectFilter(query)
  const results = useMemo(() => {
    if (!query.trim()) return [] as { name: string; detail: string }[]
    const needle = query.replace(/\D/g, '')
    if (kind === 'people') {
      return (data as Person[]).filter((person) =>
        person.name.toLowerCase().includes(query.toLowerCase()) ||
        person.cpf.replace(/\D/g, '').includes(needle) ||
        person.phone.replace(/\D/g, '').includes(needle),
      ).slice(0, 5).map((person) => ({ name: person.name, detail: person.cpf }))
    }
    return (data as typeof documents).filter((document) =>
      document.name.toLowerCase().includes(query.toLowerCase()) ||
      document.type.toLowerCase().includes(query.toLowerCase()),
    ).slice(0, 5).map((document) => ({ name: document.name, detail: document.type }))
  }, [query, data, kind])

  const handleChange = (value: string) => {
    if (kind === 'people' && /^\d/.test(value) && value.replace(/\D/g, '').length <= 11) {
      setQuery(formatSearch(value))
    } else {
      setQuery(value)
    }
  }

  return (
    <div className="relative">
      <div className="flex h-[38px] items-center gap-2 rounded-md border border-slate-200 bg-white px-3">
        <Search size={14} className="shrink-0 text-slate-400" />
        <input
          value={query}
          onChange={(event) => handleChange(event.target.value)}
          onFocus={() => setFocused(true)}
          onBlur={() => window.setTimeout(() => setFocused(false), 120)}
          placeholder={placeholder}
          className="min-w-0 flex-1 border-0 bg-transparent text-[11px] text-slate-700 outline-none placeholder:text-slate-400"
        />
        {query && (
          <>
            <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[9px] font-semibold text-slate-500">{filterType}</span>
            <button type="button" aria-label="Limpar busca" onClick={() => setQuery('')} className="text-slate-400 hover:text-slate-700">
              <X size={13} />
            </button>
          </>
        )}
      </div>
      {focused && query && (
        <div className="absolute left-0 right-0 top-[43px] z-30 rounded-lg border border-slate-200 bg-white p-1.5 shadow-xl shadow-slate-200/60">
          {results.length ? results.map((result, index) => (
            <button
              key={index}
              type="button"
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => {
                if (kind === 'people' && onSelect) {
                  const matched = (data as Person[]).find((person) => person.name === result.name)
                  if (matched) onSelect(matched)
                }
                setFocused(false)
              }}
              className="flex w-full items-center justify-between rounded-md px-3 py-2 text-left text-[11px] hover:bg-slate-50"
            >
              <span className="font-semibold text-slate-700">{result.name}</span>
              <span className="text-slate-400">{result.detail}</span>
            </button>
          )) : <p className="px-3 py-3 text-[11px] text-slate-400">Nenhum resultado encontrado</p>}
        </div>
      )}
    </div>
  )
}

function Header({ title, setOpen, userEmail, onLogout }: { title: string; setOpen: (open: boolean) => void; userEmail: string; onLogout: () => void }) {
  return (
    <header className="flex h-[72px] items-center border-b border-slate-200 bg-white px-4 md:px-3">
      <button type="button" aria-label="Abrir menu" onClick={() => setOpen(true)} className="mr-3 text-slate-500 md:hidden"><Menu size={20} /></button>
      <Building2 size={13} className="mr-2 text-slate-500" />
      <h1 className="text-[12px] font-bold text-slate-700">{title}</h1>
      <div className="ml-auto flex items-center gap-2">
        {userEmail && <span className="hidden max-w-44 truncate text-[9px] text-slate-500 sm:block">{userEmail}</span>}
        <button type="button" onClick={onLogout} className="mr-1 text-[9px] font-bold text-slate-500 hover:text-slate-800">Sair</button>
        <div className="grid h-7 w-7 place-items-center rounded-full bg-[#c79b50] text-[10px] font-bold text-white">LF</div>
      </div>
    </header>
  )
}

function DocumentsPage() {
  const [filtersOpen, setFiltersOpen] = useState(false)
  const [statusFilter, setStatusFilter] = useState('Todos')
  const [pageNumber, setPageNumber] = useState(1)
  const visibleDocuments = statusFilter === 'Todos'
    ? documents
    : documents.filter((document) => document.status === statusFilter)

  return (
    <div className="p-3 md:p-4">
      <div className="mb-3 flex gap-2">
        <div className="flex-1"><SearchBox placeholder="Buscar por nome, matrícula ou dependente..." data={documents} kind="documents" /></div>
        <button type="button" onClick={() => setFiltersOpen((value) => !value)} aria-expanded={filtersOpen} className="flex h-[38px] items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 text-[10px] font-semibold text-slate-600"><Filter size={12} /> {filtersOpen ? 'Ocultar filtros' : 'Mostrar filtros'}</button>
      </div>
      {filtersOpen && (
        <div className="mb-3 flex items-center gap-2 rounded-md border border-slate-200 bg-white p-3">
          <label className="text-[10px] font-semibold text-slate-600">Status</label>
          <select value={statusFilter} onChange={(event) => { setStatusFilter(event.target.value); setPageNumber(1) }} className="h-8 rounded-md border border-slate-200 px-2 text-[10px] text-slate-700">
            <option>Todos</option>
            <option>Validado</option>
            <option>Pendente</option>
            <option>Rejeitado</option>
          </select>
          <button type="button" onClick={() => setStatusFilter('Todos')} className="ml-auto text-[9px] font-bold text-slate-500 hover:text-slate-800">Limpar</button>
        </div>
      )}
      <div className="mb-3 grid h-12 grid-cols-5 overflow-hidden rounded-md border border-slate-200 bg-white">
        {[
          ['Total', '3720', 'bg-slate-500'],
          ['Pendentes', '74', 'bg-blue-500'],
          ['Validados', '3600', 'bg-emerald-500'],
          ['Rejeitados', '46', 'bg-rose-500'],
          ['Em revisão', '0', 'bg-amber-500'],
        ].map(([label, count, dotClass]) => (
          <div key={label} className="flex items-center justify-between px-3">
            <span className="flex items-center gap-1 text-[9px] text-slate-500"><span className={`h-1.5 w-1.5 rounded-full ${dotClass}`} />{label}</span>
            <strong className="text-[12px] text-slate-800">{count}</strong>
          </div>
        ))}
      </div>
      <div className="space-y-2">
        {visibleDocuments.map((document, index) => (
          <article key={`${document.name}-${index}`} className="grid min-h-[78px] grid-cols-1 items-center rounded-md border border-slate-200 bg-white px-4 py-3 shadow-[3px_0_0_#34c759_inset] md:grid-cols-[1.55fr_.62fr_.62fr_.62fr_.62fr]">
            <div>
              <div className="flex items-center gap-2"><h2 className="text-[10px] font-bold text-slate-800">{document.name}</h2><span className="rounded-full bg-emerald-100 px-1.5 py-0.5 text-[8px] font-bold text-emerald-600">✓ {document.status}</span></div>
              <p className="mt-2 text-[8px] text-slate-400"><span className="mr-1">▣</span>TIPO DE DOCUMENTO</p>
              <p className="text-[10px] text-slate-700">{document.type}</p>
            </div>
            <div className="hidden md:block"><p className="text-[8px] text-slate-400"><span className="mr-1">▧</span>ANEXOS</p><p className="mt-1 text-[9px] text-slate-700">{document.attachments} documento{document.attachments > 1 ? 's' : ''} anexado</p></div>
            <div className="hidden md:block"><p className="text-[8px] text-slate-400"><span className="mr-1">▣</span>ENVIADO EM</p><p className="mt-1 text-[9px] text-slate-700">{document.sent}</p></div>
            <div className="hidden md:block"><p className="text-[8px] text-slate-400"><span className="mr-1">◉</span>ENVIADO POR</p><p className="mt-1 text-[9px] text-slate-700">{document.sentBy}</p></div>
            <div className="hidden md:block"><p className="text-[8px] text-slate-400"><span className="mr-1">✓</span>VALIDADO EM</p><p className="mt-1 text-[9px] text-slate-700">{document.validated}</p></div>
          </article>
        ))}
      </div>
      <Pagination text={`Exibindo ${visibleDocuments.length} documentos de 3720 resultados`} pageNumber={pageNumber} setPageNumber={setPageNumber} />
    </div>
  )
}

function PeoplePage() {
  const [filtersOpen, setFiltersOpen] = useState(false)
  const [activeOnly, setActiveOnly] = useState(true)
  const [pageNumber, setPageNumber] = useState(1)
  const [selectedPerson, setSelectedPerson] = useState<Person | null>(null)
  const visiblePeople = activeOnly ? people : people

  const exportReport = () => {
    const header = ['Nome', 'CPF', 'Telefone', 'Idade', 'Categoria', 'Local de trabalho', 'Desde']
    const rows = visiblePeople.map((person) => [
      person.name,
      person.cpf,
      person.phone,
      person.age,
      person.category,
      person.workplace,
      person.date,
    ])
    const csv = [header, ...rows]
      .map((row) => row.map((value) => `"${String(value).replaceAll('"', '""')}"`).join(','))
      .join('\n')
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }))
    const link = document.createElement('a')
    link.href = url
    link.download = 'relatorio-segurados.csv'
    link.click()
    URL.revokeObjectURL(url)
  }

  return (
    <div className="p-3 md:p-4">
      <div className="mb-3 flex gap-2">
        <div className="flex-1"><SearchBox placeholder="Buscar segurados por nome ou CPF" data={people} kind="people" onSelect={setSelectedPerson} /></div>
        <button type="button" onClick={() => setFiltersOpen((value) => !value)} aria-expanded={filtersOpen} className="flex h-[38px] items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 text-[10px] font-semibold text-slate-600"><Filter size={12} /> {filtersOpen ? 'Ocultar filtros' : 'Mostrar filtros'}</button>
        <button type="button" onClick={exportReport} className="hidden h-[38px] items-center gap-1.5 rounded-md bg-[#17385d] px-3 text-[10px] font-bold text-white sm:flex"><Download size={12} /> Exportar Relatório</button>
      </div>
      {filtersOpen && (
        <div className="mb-3 flex items-center gap-4 rounded-md border border-slate-200 bg-white p-3">
          <label className="flex items-center gap-2 text-[10px] font-semibold text-slate-600">
            <input type="checkbox" checked={activeOnly} onChange={(event) => setActiveOnly(event.target.checked)} />
            Somente ativos
          </label>
          <button type="button" onClick={() => setActiveOnly(true)} className="ml-auto text-[9px] font-bold text-slate-500 hover:text-slate-800">Restaurar</button>
        </div>
      )}
      <div className="space-y-2">
        {visiblePeople.map((person) => (
          <article key={person.cpf} className="grid min-h-[76px] grid-cols-1 items-center rounded-md border border-slate-200 bg-white px-4 py-3 shadow-[3px_0_0_#34c759_inset] md:grid-cols-[1.1fr_.8fr_1.45fr_.55fr_auto]">
            <div>
              <div className="flex items-center gap-2"><h2 className="text-[10px] font-bold text-slate-800">{person.name}</h2><span className="rounded-full bg-emerald-100 px-1.5 py-0.5 text-[8px] font-bold text-emerald-600">{person.status}</span></div>
              <p className="mt-2 flex gap-3 text-[8px] text-slate-500"><span>▥ {person.cpf}<br/><span className="pl-3">CPF</span></span><span>♙ Ativo<br/><span className="pl-3">Situação</span></span></p>
            </div>
            <div className="hidden md:block"><p className="text-[8px] text-slate-500"><span className="mr-1">▦</span>{person.age} anos · {person.vinculo}</p><p className="mt-1 text-[9px] text-slate-700">{person.category}</p></div>
            <div className="hidden md:block"><p className="text-[8px] text-slate-500"><span className="mr-1">▣</span>Em exercício</p><p className="mt-1 text-[9px] text-slate-700">{person.workplace}</p></div>
            <div className="hidden md:block"><p className="text-[8px] text-slate-500"><span className="mr-1">○</span>Desde</p><p className="mt-1 text-[9px] text-slate-700">{person.date}</p></div>
            <button type="button" onClick={() => setSelectedPerson(person)} className="mt-3 hidden h-7 items-center gap-1 rounded-md border border-slate-200 px-2 text-[9px] font-semibold text-slate-600 md:flex"><Eye size={11} /> Ver detalhes</button>
          </article>
        ))}
      </div>
      {selectedPerson && (
        <div className="fixed inset-0 z-[60] grid place-items-center bg-slate-950/30 p-4" role="dialog" aria-modal="true" aria-labelledby="person-details-title">
          <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-5 shadow-2xl">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-[9px] font-bold uppercase tracking-wider text-slate-400">Detalhes do segurado</p>
                <h2 id="person-details-title" className="mt-1 text-[14px] font-bold text-slate-800">{selectedPerson.name}</h2>
              </div>
              <button type="button" aria-label="Fechar detalhes" onClick={() => setSelectedPerson(null)} className="text-slate-400 hover:text-slate-700"><X size={16} /></button>
            </div>
            <dl className="mt-5 grid grid-cols-2 gap-4 text-[10px]">
              <div><dt className="text-slate-400">CPF</dt><dd className="mt-1 font-semibold text-slate-700">{selectedPerson.cpf}</dd></div>
              <div><dt className="text-slate-400">Telefone</dt><dd className="mt-1 font-semibold text-slate-700">{selectedPerson.phone}</dd></div>
              <div><dt className="text-slate-400">Categoria</dt><dd className="mt-1 font-semibold text-slate-700">{selectedPerson.category}</dd></div>
              <div><dt className="text-slate-400">Desde</dt><dd className="mt-1 font-semibold text-slate-700">{selectedPerson.date}</dd></div>
              <div className="col-span-2"><dt className="text-slate-400">Local de trabalho</dt><dd className="mt-1 font-semibold text-slate-700">{selectedPerson.workplace}</dd></div>
            </dl>
          </div>
        </div>
      )}
      <Pagination text="Exibindo 10 segurados de 684 resultados" pageNumber={pageNumber} setPageNumber={setPageNumber} />
    </div>
  )
}

function Pagination({ text, pageNumber = 1, setPageNumber }: { text: string; pageNumber?: number; setPageNumber?: (page: number) => void }) {
  const changePage = (page: number) => setPageNumber?.(page)
  return (
    <footer className="mt-3 flex items-center justify-between">
      <p className="text-[9px] text-slate-500">{text}</p>
      <div className="flex items-center gap-1 text-[9px] text-slate-500">
        <button type="button" disabled={pageNumber <= 1} onClick={() => changePage(Math.max(1, pageNumber - 1))} className="flex h-7 items-center gap-1 px-2 disabled:opacity-40"><ChevronLeft size={11} /> Anterior</button>
        {[1, 2, 3, 4, 5].map((page) => <button type="button" key={page} onClick={() => changePage(page)} className={`grid h-7 w-7 place-items-center rounded ${page === pageNumber ? 'bg-[#17385d] text-white' : 'border border-slate-200 bg-white'}`}>{page}</button>)}
        <button type="button" disabled={pageNumber >= 5} onClick={() => changePage(Math.min(5, pageNumber + 1))} className="flex h-7 items-center gap-1 px-2 disabled:opacity-40">Próxima <ChevronRight size={11} /></button>
      </div>
    </footer>
  )
}

type PersonApiRequest = (
  path: string,
  options?: { method?: string; body?: unknown; retryRefresh?: boolean; accessTokenOverride?: string },
) => Promise<unknown>

type PersonRow = {
  id: number
  nome_completo: string
  cpf: string
  telefone: string
  idade: number
  vinculos: number
  dependentes: number
  situacao: string
  categoria: string
  unidade: string
  data_inicio: string
  cep: string
  pis_pasep_nis: string
  data_nascimento: string
  estado_civil: string
  matricula: string
  lotacao: string
  data_admissao: string
  beneficio_numero: string
  beneficio_concessao: string
  instituidor_nome: string
  instituidor_cpf: string
  tipo_pensao: string
  status: string
  status_prova?: string
  modalidade_atendimento?: string
  observacao_atendimento?: string
  criado_em: string
  atualizado_em: string
}

function PeopleDatabasePage({ request }: { request: PersonApiRequest }) {
  const [rows, setRows] = useState<PersonRow[]>([])
  const [total, setTotal] = useState(0)
  const [query, setQuery] = useState('')
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [formOpen, setFormOpen] = useState(true)
  const [selectedPerson, setSelectedPerson] = useState<PersonRow | null>(null)
  const [documents, setDocuments] = useState<Array<{ slot: string; label: string; status: string; filename?: string }>>([])
  const [attendanceStatus, setAttendanceStatus] = useState('Não recenseado')
  const [attendanceMode, setAttendanceMode] = useState('Presencial')
  const [attendanceObservation, setAttendanceObservation] = useState('')
  const [form, setForm] = useState({
    nome_completo: '',
    cpf: '',
    telefone: '',
    idade: '',
    vinculos: '1',
    dependentes: '0',
    situacao: 'Ativo',
    categoria: '',
    unidade: '',
    data_inicio: '',
    cep: '',
    pis_pasep_nis: '',
    data_nascimento: '',
    estado_civil: '',
    matricula: '',
    lotacao: '',
    data_admissao: '',
    beneficio_numero: '',
    beneficio_concessao: '',
    instituidor_nome: '',
    instituidor_cpf: '',
    tipo_pensao: '',
  })

  const load = async (search = '') => {
    setError('')
    try {
      const data = await request(`/pessoas?q=${encodeURIComponent(search)}&limit=100&offset=0`) as {
        pessoas: PersonRow[]
        total: number
      }
      setRows(data.pessoas)
      setTotal(data.total)
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'Não foi possível listar pessoas.')
    }
  }

  useEffect(() => {
    void load()
  }, [])

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setError('')
    setMessage('')
    try {
      const created = await request('/pessoas', {
        method: 'POST',
        body: {
          nome_completo: form.nome_completo,
          cpf: form.cpf,
          telefone: form.telefone,
          idade: Number(form.idade),
          vinculos: Number(form.vinculos),
          dependentes: Number(form.dependentes),
          situacao: form.situacao,
          categoria: form.categoria,
          unidade: form.unidade,
          data_inicio: form.data_inicio,
          cep: form.cep,
          pis_pasep_nis: form.pis_pasep_nis,
          data_nascimento: form.data_nascimento,
          estado_civil: form.estado_civil,
          matricula: form.matricula,
          lotacao: form.lotacao,
          data_admissao: form.data_admissao,
          beneficio_numero: form.beneficio_numero,
          beneficio_concessao: form.beneficio_concessao,
          instituidor_nome: form.instituidor_nome,
          instituidor_cpf: form.instituidor_cpf,
          tipo_pensao: form.tipo_pensao,
        },
      }) as PersonRow
      setRows((current) => [created, ...current.filter((row) => row.id !== created.id)])
      setTotal((current) => current + 1)
      setForm({
        nome_completo: '',
        cpf: '',
        telefone: '',
        idade: '',
        vinculos: '1',
        dependentes: '0',
        situacao: 'Ativo',
        categoria: '',
        unidade: '',
        data_inicio: '',
        cep: '',
        pis_pasep_nis: '',
        data_nascimento: '',
        estado_civil: '',
        matricula: '',
        lotacao: '',
        data_admissao: '',
        beneficio_numero: '',
        beneficio_concessao: '',
        instituidor_nome: '',
        instituidor_cpf: '',
        tipo_pensao: '',
      })
      setMessage('Pessoa cadastrada com sucesso.')
      await load(query)
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : 'Não foi possível cadastrar.')
    }
  }

  const updatePhone = async (row: PersonRow) => {
    const nextPhone = window.prompt('Novo telefone (somente dígitos):', row.telefone)
    if (!nextPhone) return
    try {
      await request(`/pessoas/${row.id}`, { method: 'PATCH', body: { telefone: nextPhone } })
      setMessage('Telefone atualizado.')
      await load(query)
    } catch (updateError) {
      setError(updateError instanceof Error ? updateError.message : 'Não foi possível atualizar.')
    }
  }

  const openDetails = async (row: PersonRow) => {
    setSelectedPerson(row)
    setAttendanceStatus(row.status_prova || 'Não recenseado')
    setAttendanceMode(row.modalidade_atendimento || 'Presencial')
    setAttendanceObservation(row.observacao_atendimento || '')
    try {
      const result = await request(`/pessoas/${row.id}/documentos`) as Array<{ slot: string; label: string; status: string; filename?: string }>
      setDocuments(result)
    } catch (detailsError) {
      setError(detailsError instanceof Error ? detailsError.message : 'Não foi possível carregar os documentos.')
    }
  }

  const uploadDocument = async (row: PersonRow, slot: string, file: File | undefined) => {
    if (!file) return
    if (!file.name.toLowerCase().endsWith('.pdf') || file.type !== 'application/pdf') {
      setError('Envie apenas PDF válido.')
      return
    }
    const formData = new FormData()
    formData.append('file', file)
    try {
      await request(`/pessoas/${row.id}/documentos/${slot}`, { method: 'POST', body: formData })
      setMessage('Documento anexado com sucesso.')
      await openDetails(row)
    } catch (uploadError) {
      setError(uploadError instanceof Error ? uploadError.message : 'Falha ao enviar PDF.')
    }
  }

  const saveAttendance = async () => {
    if (!selectedPerson) return
    const attached = documents.filter((document) => document.status === 'Anexado').length
    if (attendanceStatus === 'Válido' && attached < 6) {
      setError('Status Válido requer os 6 PDFs anexados.')
      return
    }
    try {
      await request(`/pessoas/${selectedPerson.id}/atendimento`, {
        method: 'POST',
        body: {
          status_prova: attendanceStatus,
          modalidade_atendimento: attendanceMode,
          observacao_atendimento: attendanceObservation,
          dependentes_dados: [],
        },
      })
      setMessage('Atendimento atualizado.')
      await openDetails(selectedPerson)
    } catch (attendanceError) {
      setError(attendanceError instanceof Error ? attendanceError.message : 'Não foi possível atualizar o atendimento.')
    }
  }

  const viewDocument = async (row: PersonRow, slot: string) => {
    const accessToken = sessionStorage.getItem('authAccessToken')
    const response = await fetch(`/pessoas/${row.id}/documentos/${slot}`, {
      headers: accessToken ? { Authorization: `Bearer ${accessToken}` } : {},
    })
    if (!response.ok) {
      setError('Não foi possível abrir o documento.')
      return
    }
    const blob = await response.blob()
    window.open(URL.createObjectURL(blob), '_blank', 'noopener,noreferrer')
  }

  const exportFilteredCsv = async () => {
    const accessToken = sessionStorage.getItem('authAccessToken')
    const response = await fetch(`/pessoas/exportar.csv?status_prova=${encodeURIComponent(attendanceStatus === 'Não recenseado' ? '' : attendanceStatus)}`, {
      headers: accessToken ? { Authorization: `Bearer ${accessToken}` } : {},
    })
    if (!response.ok) {
      setError('Não foi possível exportar a lista.')
      return
    }
    const blob = await response.blob()
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = 'segurados-filtrados.csv'
    link.click()
    URL.revokeObjectURL(url)
  }

  const printProtocol = async () => {
    if (!selectedPerson) return
    try {
      const protocol = await request(`/pessoas/${selectedPerson.id}/protocolo`) as {
        numero: string
        data_hora: string
        operador: string
        status_prova: string
        modalidade: string
        documentos_conferidos: string[]
        segurado: { nome_completo: string; cpf: string }
      }
      const content = `
        <html><head><title>Protocolo ${protocol.numero}</title><style>
        body{font-family:Arial,sans-serif;padding:32px;color:#1e293b}h1{font-size:20px}
        .box{border:1px solid #cbd5e1;padding:16px;margin-top:16px}.line{margin:8px 0}
        </style></head><body><h1>Comprovante de Recenseamento</h1>
        <p><strong>Protocolo:</strong> ${protocol.numero}</p>
        <div class="box"><div class="line"><strong>Nome:</strong> ${protocol.segurado.nome_completo}</div>
        <div class="line"><strong>CPF:</strong> ${protocol.segurado.cpf}</div>
        <div class="line"><strong>Data/hora:</strong> ${protocol.data_hora}</div>
        <div class="line"><strong>Operador:</strong> ${protocol.operador}</div>
        <div class="line"><strong>Status:</strong> ${protocol.status_prova}</div>
        <div class="line"><strong>Modalidade:</strong> ${protocol.modalidade}</div>
        <div class="line"><strong>Documentos:</strong> ${protocol.documentos_conferidos.join(', ') || 'Nenhum documento conferido'}</div></div>
        <script>window.onload=()=>window.print()<\/script></body></html>`
      const popup = window.open('', '_blank', 'noopener,noreferrer')
      if (popup) {
        popup.document.write(content)
        popup.document.close()
      }
    } catch (protocolError) {
      setError(protocolError instanceof Error ? protocolError.message : 'Não foi possível gerar o protocolo.')
    }
  }

  const removePerson = async (row: PersonRow) => {
    if (!window.confirm(`Excluir a pessoa ${row.id}?`)) return
    try {
      await request(`/pessoas/${row.id}`, { method: 'DELETE' })
      setMessage('Pessoa excluída.')
      await load(query)
    } catch (deleteError) {
      setError(deleteError instanceof Error ? deleteError.message : 'Não foi possível excluir.')
    }
  }

  return (
    <main className="p-3 md:p-5">
      <div className="mb-4">
        <p className="border-l-2 border-slate-800 pl-2 text-[12px] font-bold text-slate-800">Cadastro de Pessoas</p>
        <p className="mt-1 pl-2 text-[10px] text-slate-400">{total} registros cadastrados</p>
      </div>
      <section className="mb-4 rounded-md border border-slate-200 bg-white p-4">
        <div className="mb-3 flex items-center justify-between">
          <div>
            <h2 className="text-[12px] font-bold text-slate-800">Nova pessoa</h2>
            <p className="mt-1 text-[9px] text-slate-400">Preencha os dados para criar o card imediatamente</p>
          </div>
          <button type="button" onClick={() => setFormOpen((value) => !value)} className="text-[9px] font-bold text-slate-500 hover:text-slate-800">{formOpen ? 'Ocultar formulário' : 'Mostrar formulário'}</button>
        </div>
        {formOpen && (
          <form onSubmit={submit} className="grid grid-cols-1 gap-3 md:grid-cols-3">
            <label className="grid gap-1 text-[9px] font-bold text-slate-600">Nome completo
              <input value={form.nome_completo} onChange={(event) => setForm((current) => ({ ...current, nome_completo: event.target.value }))} required minLength={3} maxLength={160} className="h-9 rounded-md border border-slate-200 px-3 text-[10px] font-normal outline-none focus:border-[#17385d]" />
            </label>
            <label className="grid gap-1 text-[9px] font-bold text-slate-600">CPF
              <input value={form.cpf} onChange={(event) => {
                const digits = event.target.value.replace(/\D/g, '').slice(0, 11)
                const masked = digits.length > 9
                  ? `${digits.slice(0, 3)}.${digits.slice(3, 6)}.${digits.slice(6, 9)}-${digits.slice(9)}`
                  : digits.length > 6
                    ? `${digits.slice(0, 3)}.${digits.slice(3, 6)}.${digits.slice(6)}`
                    : digits.length > 3
                      ? `${digits.slice(0, 3)}.${digits.slice(3)}`
                      : digits
                setForm((current) => ({ ...current, cpf: masked }))
              }} required minLength={14} maxLength={14} inputMode="numeric" placeholder="000.000.000-00" className="h-9 rounded-md border border-slate-200 px-3 text-[10px] font-normal outline-none focus:border-[#17385d]" />
            </label>
            <label className="grid gap-1 text-[9px] font-bold text-slate-600">Telefone
              <input value={form.telefone} onChange={(event) => setForm((current) => ({ ...current, telefone: event.target.value.replace(/\D/g, '').slice(0, 15) }))} required inputMode="numeric" placeholder="DDD + número" minLength={10} maxLength={15} className="h-9 rounded-md border border-slate-200 px-3 text-[10px] font-normal outline-none focus:border-[#17385d]" />
            </label>
            <label className="grid gap-1 text-[9px] font-bold text-slate-600">Idade
              <input type="number" value={form.idade} onChange={(event) => setForm((current) => ({ ...current, idade: event.target.value }))} required min={0} max={120} className="h-9 rounded-md border border-slate-200 px-3 text-[10px] font-normal outline-none" />
            </label>
            <label className="grid gap-1 text-[9px] font-bold text-slate-600">Vínculos
              <input type="number" value={form.vinculos} onChange={(event) => setForm((current) => ({ ...current, vinculos: event.target.value }))} required min={1} max={20} className="h-9 rounded-md border border-slate-200 px-3 text-[10px] font-normal outline-none" />
            </label>
            <label className="grid gap-1 text-[9px] font-bold text-slate-600">Dependentes
              <input type="number" value={form.dependentes} onChange={(event) => setForm((current) => ({ ...current, dependentes: event.target.value }))} required min={0} max={50} className="h-9 rounded-md border border-slate-200 px-3 text-[10px] font-normal outline-none" />
            </label>
            <label className="grid gap-1 text-[9px] font-bold text-slate-600">Situação
              <select value={form.situacao} onChange={(event) => setForm((current) => ({ ...current, situacao: event.target.value }))} className="h-9 rounded-md border border-slate-200 px-3 text-[10px] font-normal outline-none"><option>Ativo</option><option>Afastado</option><option>Aposentado</option><option>Pensionista</option><option>Inativo</option></select>
            </label>
            <label className="grid gap-1 text-[9px] font-bold text-slate-600">Cargo / categoria
              <input value={form.categoria} onChange={(event) => setForm((current) => ({ ...current, categoria: event.target.value }))} required maxLength={160} className="h-9 rounded-md border border-slate-200 px-3 text-[10px] font-normal outline-none" />
            </label>
            <label className="grid gap-1 text-[9px] font-bold text-slate-600">Escola / unidade
              <input value={form.unidade} onChange={(event) => setForm((current) => ({ ...current, unidade: event.target.value }))} required maxLength={200} className="h-9 rounded-md border border-slate-200 px-3 text-[10px] font-normal outline-none" />
            </label>
            <label className="grid gap-1 text-[9px] font-bold text-slate-600">Data de ingresso
              <input type="date" value={form.data_inicio} onChange={(event) => setForm((current) => ({ ...current, data_inicio: event.target.value }))} required className="h-9 rounded-md border border-slate-200 px-3 text-[10px] font-normal outline-none" />
            </label>
            <label className="grid gap-1 text-[9px] font-bold text-slate-600">PIS/PASEP/NIS
              <input value={form.pis_pasep_nis} onChange={(event) => setForm((current) => ({ ...current, pis_pasep_nis: event.target.value.replace(/\D/g, '').slice(0, 14) }))} inputMode="numeric" placeholder="Somente números" className="h-9 rounded-md border border-slate-200 px-3 text-[10px] font-normal outline-none" />
            </label>
            <label className="grid gap-1 text-[9px] font-bold text-slate-600">Data de nascimento
              <input type="date" value={form.data_nascimento} onChange={(event) => setForm((current) => ({ ...current, data_nascimento: event.target.value }))} className="h-9 rounded-md border border-slate-200 px-3 text-[10px] font-normal outline-none" />
            </label>
            <label className="grid gap-1 text-[9px] font-bold text-slate-600">Estado civil
              <select value={form.estado_civil} onChange={(event) => setForm((current) => ({ ...current, estado_civil: event.target.value }))} className="h-9 rounded-md border border-slate-200 px-3 text-[10px] font-normal outline-none"><option value="">Selecione</option><option>Solteiro(a)</option><option>Casado(a)</option><option>Divorciado(a)</option><option>Viúvo(a)</option><option>União estável</option></select>
            </label>
            <label className="grid gap-1 text-[9px] font-bold text-slate-600">CEP
              <input value={form.cep} onChange={(event) => {
                const digits = event.target.value.replace(/\D/g, '').slice(0, 8)
                setForm((current) => ({ ...current, cep: digits.length > 5 ? `${digits.slice(0, 5)}-${digits.slice(5)}` : digits }))
              }} inputMode="numeric" placeholder="00000-000" className="h-9 rounded-md border border-slate-200 px-3 text-[10px] font-normal outline-none" />
            </label>
            {form.situacao === 'Ativo' && (
              <>
                <label className="grid gap-1 text-[9px] font-bold text-slate-600">Matrícula
                  <input value={form.matricula} onChange={(event) => setForm((current) => ({ ...current, matricula: event.target.value }))} className="h-9 rounded-md border border-slate-200 px-3 text-[10px] font-normal outline-none" />
                </label>
                <label className="grid gap-1 text-[9px] font-bold text-slate-600">Lotação
                  <input value={form.lotacao} onChange={(event) => setForm((current) => ({ ...current, lotacao: event.target.value }))} className="h-9 rounded-md border border-slate-200 px-3 text-[10px] font-normal outline-none" />
                </label>
                <label className="grid gap-1 text-[9px] font-bold text-slate-600">Data de admissão
                  <input type="date" value={form.data_admissao} onChange={(event) => setForm((current) => ({ ...current, data_admissao: event.target.value }))} className="h-9 rounded-md border border-slate-200 px-3 text-[10px] font-normal outline-none" />
                </label>
              </>
            )}
            {form.situacao === 'Aposentado' && (
              <>
                <label className="grid gap-1 text-[9px] font-bold text-slate-600">Número do benefício
                  <input value={form.beneficio_numero} onChange={(event) => setForm((current) => ({ ...current, beneficio_numero: event.target.value }))} className="h-9 rounded-md border border-slate-200 px-3 text-[10px] font-normal outline-none" />
                </label>
                <label className="grid gap-1 text-[9px] font-bold text-slate-600">Data da concessão
                  <input type="date" value={form.beneficio_concessao} onChange={(event) => setForm((current) => ({ ...current, beneficio_concessao: event.target.value }))} className="h-9 rounded-md border border-slate-200 px-3 text-[10px] font-normal outline-none" />
                </label>
              </>
            )}
            {form.situacao === 'Pensionista' && (
              <>
                <label className="grid gap-1 text-[9px] font-bold text-slate-600">Nome do instituidor
                  <input value={form.instituidor_nome} onChange={(event) => setForm((current) => ({ ...current, instituidor_nome: event.target.value }))} className="h-9 rounded-md border border-slate-200 px-3 text-[10px] font-normal outline-none" />
                </label>
                <label className="grid gap-1 text-[9px] font-bold text-slate-600">CPF do instituidor
                  <input value={form.instituidor_cpf} onChange={(event) => setForm((current) => ({ ...current, instituidor_cpf: event.target.value }))} inputMode="numeric" className="h-9 rounded-md border border-slate-200 px-3 text-[10px] font-normal outline-none" />
                </label>
                <label className="grid gap-1 text-[9px] font-bold text-slate-600">Tipo de pensão/dependência
                  <select value={form.tipo_pensao} onChange={(event) => setForm((current) => ({ ...current, tipo_pensao: event.target.value }))} className="h-9 rounded-md border border-slate-200 px-3 text-[10px] font-normal outline-none"><option value="">Selecione</option><option>Cônjuge</option><option>Filho menor</option><option>Filho inválido</option><option>Filho maior estudante</option><option>Ex-cônjuge</option></select>
                </label>
              </>
            )}
            <button type="submit" className="h-9 self-end rounded-md bg-[#17385d] px-4 text-[10px] font-bold text-white">Cadastrar pessoa</button>
          </form>
        )}
      </section>
      <div className="mb-3 flex gap-2">
          <div className="relative flex-1">
            <Search size={13} className="absolute left-3 top-3.5 text-slate-400" />
            <input value={query} onChange={(event) => { setQuery(event.target.value); void load(event.target.value) }} placeholder="Buscar por CPF, matrícula ou nome" className="h-10 w-full rounded-md border border-slate-200 pl-8 pr-3 text-[11px] outline-none" />
          </div>
          <button type="button" onClick={() => void exportFilteredCsv()} className="h-10 rounded-md border border-slate-200 px-3 text-[9px] font-bold text-slate-600">Exportar CSV filtrado</button>
      </div>
      {message && <p className="mb-3 text-[11px] text-emerald-600">{message}</p>}
      {error && <p className="mb-3 text-[11px] text-rose-600">{error}</p>}
      <div className="grid grid-cols-1 gap-3 xl:grid-cols-2">
        {rows.map((row) => (
          <article key={row.id} className="rounded-md border border-slate-200 bg-white p-4 shadow-[3px_0_0_#34c759_inset]">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-[12px] font-bold text-slate-800">{row.nome_completo || `Pessoa cadastrada #${row.id}`}</h3>
                <p className="mt-1 text-[9px] text-slate-400">ID {row.id} · Registro {row.status || 'Pendente'}</p>
              </div>
              <span className={`rounded-full px-2 py-1 text-[8px] font-bold ${row.status === 'Aprovado' ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-100 text-slate-600'}`}>{row.status || 'Pendente'}</span>
            </div>
            <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-3 text-[9px] md:grid-cols-3">
              <div><dt className="text-slate-400">CPF</dt><dd className="mt-1 font-semibold text-slate-700">{row.cpf || 'Não informado'}</dd></div>
              <div><dt className="text-slate-400">Telefone</dt><dd className="mt-1 font-semibold text-slate-700">{row.telefone}</dd></div>
              <div><dt className="text-slate-400">Idade</dt><dd className="mt-1 font-semibold text-slate-700">{row.idade ? `${row.idade} anos` : 'Não informada'}</dd></div>
              <div><dt className="text-slate-400">Situação</dt><dd className="mt-1 font-semibold text-slate-700">{row.situacao || 'Ativo'}</dd></div>
              <div><dt className="text-slate-400">Cargo / categoria</dt><dd className="mt-1 font-semibold text-slate-700">{row.categoria || 'Não informado'}</dd></div>
              <div><dt className="text-slate-400">Desde</dt><dd className="mt-1 font-semibold text-slate-700">{row.data_inicio || 'Não informada'}</dd></div>
              <div className="col-span-2 md:col-span-3"><dt className="text-slate-400">Escola / unidade</dt><dd className="mt-1 font-semibold text-slate-700">{row.unidade || 'Não informada'}</dd></div>
            </dl>
            <div className="mt-4 flex justify-end gap-2 border-t border-slate-100 pt-3">
              <button type="button" onClick={() => void openDetails(row)} className="h-8 rounded border border-slate-200 px-3 text-[9px] font-semibold text-slate-600">Ver detalhes</button>
              <button type="button" onClick={() => void updatePhone(row)} className="h-8 rounded border border-slate-200 px-3 text-[9px] font-semibold text-slate-600">Editar telefone</button>
              <button type="button" onClick={() => void removePerson(row)} className="h-8 rounded border border-rose-200 px-3 text-[9px] font-semibold text-rose-600">Excluir</button>
            </div>
          </article>
        ))}
        {rows.length === 0 && (
          <div className="col-span-full rounded-md border border-dashed border-slate-200 py-12 text-center text-[11px] text-slate-400">Nenhuma pessoa encontrada.</div>
        )}
      </div>
      {selectedPerson && (
        <div className="fixed inset-0 z-[70] grid place-items-center bg-slate-950/35 p-3" role="dialog" aria-modal="true">
          <div className="max-h-[92vh] w-full max-w-3xl overflow-y-auto rounded-xl border border-slate-200 bg-white p-5 shadow-2xl">
            <div className="flex items-start justify-between gap-4">
              <div><p className="text-[9px] font-bold uppercase tracking-wider text-slate-400">Detalhes do atendimento</p><h2 className="mt-1 text-[15px] font-bold text-slate-800">{selectedPerson.nome_completo || `Pessoa #${selectedPerson.id}`}</h2></div>
              <button type="button" aria-label="Fechar" onClick={() => setSelectedPerson(null)} className="text-slate-400 hover:text-slate-700"><X size={18} /></button>
            </div>
            <div className="mt-5 grid gap-4 md:grid-cols-2">
              <div className="rounded-md border border-slate-200 p-4">
                <h3 className="text-[11px] font-bold text-slate-800">Atendimento</h3>
                <div className="mt-3 grid gap-3">
                  <label className="grid gap-1 text-[9px] font-bold text-slate-600">Status da prova de vida
                    <select value={attendanceStatus} onChange={(event) => setAttendanceStatus(event.target.value)} className="h-9 rounded-md border border-slate-200 px-3 text-[10px] outline-none"><option>Não recenseado</option><option>Não compareceu</option><option>Ausente</option><option>Válido</option></select>
                  </label>
                  <label className="grid gap-1 text-[9px] font-bold text-slate-600">Modalidade
                    <select value={attendanceMode} onChange={(event) => setAttendanceMode(event.target.value)} className="h-9 rounded-md border border-slate-200 px-3 text-[10px] outline-none"><option>Presencial</option><option>Remota/Digital</option><option>Visita Domiciliar</option><option>Por Procuração/Curatela</option></select>
                  </label>
                  <label className="grid gap-1 text-[9px] font-bold text-slate-600">Observação
                    <textarea value={attendanceObservation} onChange={(event) => setAttendanceObservation(event.target.value)} rows={3} className="rounded-md border border-slate-200 p-3 text-[10px] outline-none" />
                  </label>
                  <button type="button" onClick={() => void saveAttendance()} className="h-9 rounded-md bg-[#17385d] text-[10px] font-bold text-white">Salvar atendimento</button>
                </div>
              </div>
              <div className="rounded-md border border-slate-200 p-4">
                <h3 className="text-[11px] font-bold text-slate-800">Documentos PDF</h3>
                <p className="mt-1 text-[9px] text-slate-400">Somente arquivos reais com assinatura %PDF-</p>
                <div className="mt-3 space-y-2">
                  {documents.map((document) => (
                    <div key={document.slot} className="flex items-center gap-2 rounded-md border border-slate-100 p-2">
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[9px] font-bold text-slate-700">{document.label}</p>
                        <p className={`mt-1 text-[8px] font-semibold ${document.status === 'Anexado' ? 'text-emerald-600' : 'text-amber-600'}`}>{document.status}</p>
                        {document.filename && <p className="mt-1 truncate text-[8px] text-slate-400">{document.filename}</p>}
                      </div>
                      {document.status === 'Anexado' && (
                        <button type="button" onClick={() => void viewDocument(selectedPerson, document.slot)} className="rounded border border-slate-200 px-2 py-1 text-[8px] font-semibold text-slate-600">Abrir</button>
                      )}
                      <label className="cursor-pointer rounded border border-slate-200 px-2 py-1 text-[8px] font-semibold text-slate-600">{document.status === 'Anexado' ? 'Substituir' : 'Anexar'}
                        <input type="file" accept=".pdf,application/pdf" className="sr-only" onChange={(event) => void uploadDocument(selectedPerson, document.slot, event.target.files?.[0])} />
                      </label>
                    </div>
                  ))}
                </div>
              </div>
            </div>
            <div className="mt-4 flex justify-end">
              <button type="button" onClick={() => void printProtocol()} className="h-9 rounded-md bg-[#17385d] px-4 text-[10px] font-bold text-white">Gerar comprovante/protocolo</button>
            </div>
          </div>
        </div>
      )}
    </main>
  )
}

type DashboardData = {
  geral: {
    total: number
    telefones_unicos: number
    cpfs_unicos: number
    aprovados: number
    pendentes: number
    em_validacao: number
    reprovados: number
  }
  status: Array<{ status: string; total: number }>
  situacoes: Array<{ situacao: string; total: number }>
  categorias: Array<{ categoria: string; total: number }>
  unidades: Array<{ unidade: string; total: number }>
  idades: Array<{ faixa: string; total: number }>
  gerado_em: string
}

function AcopladorPage({ request }: { request: PersonApiRequest }) {
  const [file, setFile] = useState<File | null>(null)
  const [replace, setReplace] = useState(false)
  const [result, setResult] = useState<Record<string, unknown> | null>(null)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [uploading, setUploading] = useState(false)

  const upload = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!file) {
      setError('Selecione um arquivo CSV.')
      return
    }
    setUploading(true)
    setError('')
    setMessage('')
    try {
      const form = new FormData()
      form.append('file', file)
      const data = await request(`/acoplador/importar-csv?substituir=${replace}`, {
        method: 'POST',
        body: form,
      }) as Record<string, unknown>
      setResult(data)
      setMessage(`${String(data.importados)} registros importados com sucesso.`)
    } catch (uploadError) {
      setError(uploadError instanceof Error ? uploadError.message : 'Não foi possível importar o arquivo.')
    } finally {
      setUploading(false)
    }
  }

  const downloadPdf = () => {
    const accessToken = sessionStorage.getItem('authAccessToken')
    void fetch('/acoplador/relatorio.pdf', {
      headers: accessToken ? { Authorization: `Bearer ${accessToken}` } : {},
    }).then(async (response) => {
      if (!response.ok) throw new Error('Não foi possível gerar o relatório.')
      const blob = await response.blob()
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = 'relatorio-pessoas.pdf'
      link.click()
      URL.revokeObjectURL(url)
    }).catch((downloadError) => setError(downloadError instanceof Error ? downloadError.message : 'Falha no relatório.'))
  }

  return (
    <main className="p-3 md:p-5">
      <div className="mb-4">
        <p className="border-l-2 border-slate-800 pl-2 text-[12px] font-bold text-slate-800">Acoplador de Dados</p>
        <p className="mt-1 pl-2 text-[10px] text-slate-400">Importe dados, consolide indicadores e gere relatórios</p>
      </div>
      <section className="grid gap-4 lg:grid-cols-[minmax(0,.75fr)_minmax(320px,.25fr)]">
        <form onSubmit={upload} className="rounded-md border border-slate-200 bg-white p-5">
          <div className="flex items-center gap-3">
            <div className="grid h-10 w-10 place-items-center rounded-md bg-slate-100 text-slate-600"><Upload size={18} /></div>
            <div><h2 className="text-[12px] font-bold text-slate-800">Importar arquivo CSV</h2><p className="mt-1 text-[9px] text-slate-400">Até 10 MB · UTF-8 · colunas id, nome, cpf, telefone e demais dados</p></div>
          </div>
          <label className="mt-5 grid min-h-28 place-items-center rounded-md border border-dashed border-slate-300 bg-slate-50 text-center">
            <input type="file" accept=".csv,text/csv" onChange={(event) => setFile(event.target.files?.[0] ?? null)} className="sr-only" />
            <div><Upload size={20} className="mx-auto mb-2 text-slate-400" /><p className="text-[10px] font-semibold text-slate-600">{file ? file.name : 'Clique para selecionar o CSV'}</p></div>
          </label>
          <label className="mt-4 flex items-center gap-2 text-[10px] text-slate-600"><input type="checkbox" checked={replace} onChange={(event) => setReplace(event.target.checked)} />Substituir toda a base antes da importação</label>
          {message && <p className="mt-4 text-[11px] text-emerald-600">{message}</p>}
          {error && <p className="mt-4 text-[11px] text-rose-600">{error}</p>}
          <button type="submit" disabled={uploading} className="mt-5 h-10 w-full rounded-md bg-[#17385d] text-[10px] font-bold text-white disabled:opacity-60">{uploading ? 'Importando...' : 'Importar e atualizar dashboard'}</button>
        </form>
        <aside className="rounded-md border border-slate-200 bg-white p-5">
          <h2 className="text-[12px] font-bold text-slate-800">Relatório PDF</h2>
          <p className="mt-2 text-[10px] leading-5 text-slate-500">Gera um documento extenso com resumo executivo, distribuição por status, situação, idade, categoria e unidade.</p>
          <button type="button" onClick={downloadPdf} className="mt-5 flex h-10 w-full items-center justify-center gap-2 rounded-md border border-slate-200 text-[10px] font-bold text-slate-700 hover:bg-slate-50"><Download size={13} /> Baixar relatório PDF</button>
        </aside>
      </section>
      {result && (
        <section className="mt-4 rounded-md border border-slate-200 bg-white p-5">
          <h2 className="text-[12px] font-bold text-slate-800">Resultado da importação</h2>
          <div className="mt-3 grid grid-cols-2 gap-2 md:grid-cols-4">
            <div className="rounded-md bg-slate-50 p-3"><p className="text-[8px] text-slate-400">Importados</p><strong className="mt-1 block text-[16px] text-slate-800">{String(result.importados)}</strong></div>
            <div className="rounded-md bg-slate-50 p-3"><p className="text-[8px] text-slate-400">Validações</p><strong className="mt-1 block text-[16px] text-slate-800">{String(result.validacoes)}</strong></div>
            <div className="rounded-md bg-slate-50 p-3"><p className="text-[8px] text-slate-400">Arquivo</p><strong className="mt-1 block truncate text-[10px] text-slate-800">{String(result.arquivo)}</strong></div>
          </div>
        </section>
      )}
    </main>
  )
}

function DashboardPage({ request }: { request: PersonApiRequest }) {
  const [data, setData] = useState<DashboardData | null>(null)
  useEffect(() => {
    void request('/dashboard/pessoas').then((value) => setData(value as DashboardData)).catch(() => setData(null))
  }, [])
  const cards = [
    { label: 'TOTAL DE PESSOAS', value: String(data?.geral.total ?? 0), icon: Users, color: 'text-emerald-500', line: 'border-l-emerald-500' },
    { label: 'APROVADOS', value: String(data?.geral.aprovados ?? 0), icon: Users, color: 'text-indigo-700', line: 'border-l-indigo-700' },
    { label: 'PENDENTES', value: String(data?.geral.pendentes ?? 0), icon: ShieldCheck, color: 'text-amber-500', line: 'border-l-amber-500' },
    { label: 'REPROVADOS', value: String(data?.geral.reprovados ?? 0), icon: TriangleAlert, color: 'text-rose-500', line: 'border-l-rose-500' },
  ]
  return (
    <main className="p-3 md:p-4">
      <section>
        <p className="border-l-2 border-slate-800 pl-2 text-[10px] font-bold text-slate-800">Visão Geral</p>
        <p className="mt-1 pl-2 text-[9px] text-slate-400">Informações gerais do sistema</p>
        <div className="mt-3 grid grid-cols-2 gap-2 lg:grid-cols-5">
          {cards.map((card) => {
            const Icon = card.icon
            return (
              <article key={card.label} className={`flex h-[82px] items-center rounded-md border border-slate-200 border-l-[3px] bg-white ${card.line}`}>
                <div className="w-full px-3"><Icon size={14} className={`mb-3 ${card.color}`} /><p className="text-[8px] font-bold text-slate-500">{card.label}</p><strong className="mt-1 block text-[16px] text-slate-800">{card.value}</strong></div>
              </article>
            )
          })}
          <article className="hidden h-[82px] items-center rounded-md border border-slate-200 border-l-[3px] border-l-slate-500 bg-white lg:flex"><div className="px-3"><Users size={14} className="mb-3 text-slate-400" /></div></article>
        </div>
      </section>
      <section className="mt-5">
        <p className="border-l-2 border-slate-800 pl-2 text-[10px] font-bold text-slate-800">Relatórios</p>
        <p className="mt-1 pl-2 text-[9px] text-slate-400">Visualize relatórios do sistema</p>
        <div className="mt-3 rounded-md border border-slate-200 bg-white p-4">
          <h2 className="text-[11px] font-bold text-slate-800">Resumo por Unidade</h2>
          <p className="mt-1 text-[8px] text-slate-400">Visão consolidada pela base acoplada · Atualizado {data?.gerado_em ? data.gerado_em : 'aguardando dados'}</p>
          <div className="mt-3 overflow-x-auto">
            <table className="w-full min-w-[860px] text-left">
              <thead><tr className="border-b border-slate-200 text-[8px] text-slate-500">{['Órgão', 'Poder', 'Total', 'Recenseados', 'Higienizados', 'Abandonados', 'Ausentes', 'Não iniciados', 'Taxa de recenseamento', 'Taxa de higienização', 'Conclusão / Meta', 'Dias restantes', 'Última atualização', 'Tendência'].map((head) => <th key={head} className="px-2 py-2 font-semibold">{head}</th>)}</tr></thead>
              <tbody>
                {(data?.unidades ?? []).map((unit) => (
                  <tr key={unit.unidade} className="border-b border-slate-100 text-[8px] text-slate-600">
                    <td className="px-2 py-3"><strong className="block text-slate-700">{unit.unidade}</strong></td>
                    <td className="px-2">Administrativo</td><td className="px-2">{unit.total}</td><td className="px-2">{unit.total}</td><td className="px-2 text-amber-500">0</td><td className="px-2 text-rose-500">0</td><td className="px-2">0</td><td className="px-2">0</td><td className="px-2 font-bold text-slate-700">100%</td><td className="px-2">0%</td>
                    <td className="px-2"><span className="mr-1 inline-block h-1.5 w-16 rounded-full bg-slate-200"><span className="block h-1.5 w-full rounded-full bg-sky-900" /></span></td>
                    <td className="px-2">-</td><td className="px-2">{data?.gerado_em ?? '-'}</td><td className="px-2 font-bold text-sky-700">Novo</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pagination text="Mostrando 1 a 5 de 32 órgãos" />
        </div>
      </section>
    </main>
  )
}

function App() {
  const [page, setPage] = useState<Page>('Dashboard')
  const [open, setOpen] = useState(false)
  const [mode, setMode] = useState<'login' | 'register'>('login')
  const [authenticated, setAuthenticated] = useState(false)
  const [checkingSession, setCheckingSession] = useState(() => Boolean(sessionStorage.getItem('authAccessToken')))
  const [authMessage, setAuthMessage] = useState('')
  const [authError, setAuthError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [userEmail, setUserEmail] = useState('')
  const [accessToken, setAccessToken] = useState(() => sessionStorage.getItem('authAccessToken'))
  const [refreshToken, setRefreshToken] = useState(() => sessionStorage.getItem('authRefreshToken'))

  const clearSession = async () => {
    if (refreshToken) {
      try {
        await fetch('/logout', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ refresh_token: refreshToken }),
        })
      } catch {
        // Limpa a sessão local mesmo quando o servidor estiver indisponível.
      }
    }
    sessionStorage.removeItem('authAccessToken')
    sessionStorage.removeItem('authRefreshToken')
    setAccessToken(null)
    setRefreshToken(null)
    setAuthenticated(false)
  }

  const apiRequest = async (path: string, options: { method?: string; body?: unknown | FormData; retryRefresh?: boolean; accessTokenOverride?: string } = {}) => {
    const headers: Record<string, string> = {}
    if (options.body !== undefined && !(options.body instanceof FormData)) headers['Content-Type'] = 'application/json'
    const requestAccessToken = options.accessTokenOverride ?? accessToken
    if (requestAccessToken) headers.Authorization = `Bearer ${requestAccessToken}`
    const response = await fetch(path, {
      method: options.method ?? 'GET',
      headers,
      body: options.body === undefined
        ? undefined
        : options.body instanceof FormData
          ? options.body
          : JSON.stringify(options.body),
    })
    const text = await response.text()
    let data: unknown = null
    try {
      data = text ? JSON.parse(text) : null
    } catch {
      data = text
    }

    if (response.status === 401 && options.retryRefresh !== false && refreshToken && !['/login', '/refresh'].includes(path)) {
      const refreshResponse = await fetch('/refresh', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refresh_token: refreshToken }),
      })
      if (!refreshResponse.ok) {
        clearSession()
        throw new Error('Sua sessão expirou. Entre novamente.')
      }
      const tokens = await refreshResponse.json() as { access_token: string; refresh_token: string }
      sessionStorage.setItem('authAccessToken', tokens.access_token)
      sessionStorage.setItem('authRefreshToken', tokens.refresh_token)
      setAccessToken(tokens.access_token)
      setRefreshToken(tokens.refresh_token)
      return apiRequest(path, { ...options, retryRefresh: false, accessTokenOverride: tokens.access_token })
    }

    if (!response.ok) {
      const payload = data as { detail?: string | Array<{ msg?: string }> }
      const detail = Array.isArray(payload?.detail)
        ? payload.detail.map((item) => item.msg).filter(Boolean).join(' ')
        : payload?.detail
      const suffix = response.status === 429
        ? ` Aguarde ${response.headers.get('Retry-After') ?? 'alguns'} segundos.`
        : ''
      throw new Error(`${detail ?? `Falha na requisição (${response.status}).`}${suffix}`)
    }
    return data
  }

  useEffect(() => {
    const savedAccessToken = sessionStorage.getItem('authAccessToken')
    const savedRefreshToken = sessionStorage.getItem('authRefreshToken')
    if (!savedAccessToken) return

    void (async () => {
      try {
        let response = await fetch('/me', {
          headers: { Authorization: `Bearer ${savedAccessToken}` },
        })
        if (response.status === 401 && savedRefreshToken) {
          const refreshResponse = await fetch('/refresh', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ refresh_token: savedRefreshToken }),
          })
          if (refreshResponse.ok) {
            const tokens = await refreshResponse.json() as { access_token: string; refresh_token: string }
            sessionStorage.setItem('authAccessToken', tokens.access_token)
            sessionStorage.setItem('authRefreshToken', tokens.refresh_token)
            setAccessToken(tokens.access_token)
            setRefreshToken(tokens.refresh_token)
            response = await fetch('/me', {
              headers: { Authorization: `Bearer ${tokens.access_token}` },
            })
          }
        }
        if (!response.ok) throw new Error('Sessão inválida.')
        const user = await response.json() as { email: string }
        setUserEmail(user.email)
        setAuthenticated(true)
      } catch {
        sessionStorage.removeItem('authAccessToken')
        sessionStorage.removeItem('authRefreshToken')
        setAccessToken(null)
        setRefreshToken(null)
      } finally {
        setCheckingSession(false)
      }
    })()
  }, [])

  const submitAuth = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const email = String(form.get('email') ?? '').trim()
    const password = String(form.get('password') ?? '')
    setSubmitting(true)
    setAuthError('')
    setAuthMessage('')
    try {
      if (mode === 'register') {
        await apiRequest('/register', {
          method: 'POST',
          body: { email, password },
        })
        setMode('login')
        setAuthMessage('Conta criada. Entre com seu e-mail e senha.')
        return
      }
      const tokens = await apiRequest('/login', {
        method: 'POST',
        body: { email, password },
      }) as { access_token: string; refresh_token: string }
      sessionStorage.setItem('authAccessToken', tokens.access_token)
      sessionStorage.setItem('authRefreshToken', tokens.refresh_token)
      setAccessToken(tokens.access_token)
      setRefreshToken(tokens.refresh_token)
      const user = await apiRequest('/me', { accessTokenOverride: tokens.access_token })
      setUserEmail((user as { email: string }).email)
      setAuthenticated(true)
    } catch (error) {
      setAuthError(error instanceof Error ? error.message : 'Não foi possível autenticar.')
    } finally {
      setSubmitting(false)
    }
  }

  if (checkingSession) {
    return (
      <div className="grid min-h-screen place-items-center bg-[#f8fafc]">
        <p className="text-[12px] font-semibold text-slate-500">Verificando sessão...</p>
      </div>
    )
  }

  if (!authenticated) {
    return (
      <main className="grid min-h-screen place-items-center bg-[radial-gradient(circle_at_top_left,_#eef3f8,_#f8fafc_38%,_#eef2f7)] px-4">
        <section className="w-full max-w-[410px] rounded-xl border border-slate-200 bg-white p-8 shadow-[0_24px_70px_rgba(15,23,42,.10)]">
          <div className="mb-8 flex items-end">
            <span className="text-[32px] font-medium leading-none tracking-[-0.08em] text-[#596675]">Dota</span>
            <span className="text-[32px] font-medium leading-none tracking-[-0.09em] text-[#c39a55]">l</span>
          </div>
          <p className="mb-2 text-[10px] font-bold uppercase tracking-[0.12em] text-[#c39a55]">Consultoria</p>
          <h1 className="text-[24px] font-bold tracking-tight text-slate-900">
            {mode === 'login' ? 'Bem-vindo de volta' : 'Crie sua conta'}
          </h1>
          <p className="mt-2 text-[12px] leading-5 text-slate-500">
            {mode === 'login' ? 'Entre para acessar o sistema previdenciário.' : 'Cadastre-se para acessar o ambiente.'}
          </p>
          <div className="mt-6 grid grid-cols-2 rounded-md bg-slate-100 p-1">
            <button type="button" onClick={() => { setMode('login'); setAuthError(''); setAuthMessage('') }} className={`h-9 rounded text-[11px] font-bold ${mode === 'login' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500'}`}>Entrar</button>
            <button type="button" onClick={() => { setMode('register'); setAuthError(''); setAuthMessage('') }} className={`h-9 rounded text-[11px] font-bold ${mode === 'register' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500'}`}>Criar conta</button>
          </div>
          <form onSubmit={submitAuth} className="mt-5 space-y-4">
            <label className="grid gap-2 text-[11px] font-bold text-slate-700">
              E-mail
              <input name="email" type="email" required autoComplete="email" placeholder="voce@exemplo.com" className="h-11 rounded-md border border-slate-200 px-3 text-[12px] font-normal outline-none transition focus:border-[#17385d] focus:ring-3 focus:ring-[#17385d]/10" />
            </label>
            <label className="grid gap-2 text-[11px] font-bold text-slate-700">
              Senha
              <input name="password" type="password" required autoComplete={mode === 'login' ? 'current-password' : 'new-password'} placeholder="Sua senha" className="h-11 rounded-md border border-slate-200 px-3 text-[12px] font-normal outline-none transition focus:border-[#17385d] focus:ring-3 focus:ring-[#17385d]/10" />
            </label>
            {mode === 'register' && <p className="text-[10px] leading-4 text-slate-400">Use 8 caracteres com maiúscula, minúscula, número e símbolo.</p>}
            {authError && <p role="alert" className="text-[11px] leading-4 text-rose-600">{authError}</p>}
            {authMessage && <p role="status" className="text-[11px] leading-4 text-emerald-600">{authMessage}</p>}
            <button type="submit" disabled={submitting} className="h-11 w-full rounded-md bg-[#17385d] text-[12px] font-bold text-white transition hover:bg-[#0f2a47] disabled:opacity-60">
              {submitting ? 'Verificando...' : mode === 'login' ? 'Entrar' : 'Criar conta'}
            </button>
          </form>
        </section>
      </main>
    )
  }

  return (
    <div className="min-h-screen bg-[#f8fafc]">
      <Sidebar page={page} setPage={setPage} open={open} setOpen={setOpen} />
      <div className="md:pl-[132px]">
        <Header
          title={page === 'Dashboard' ? 'Sistema Previdenciário' : page === 'Pessoas' ? 'Pessoas' : page === 'Acoplador' ? 'Acoplador de Dados' : page === 'Segurados' ? 'Segurados' : 'Gestão de Documentos'}
          setOpen={setOpen}
          userEmail={userEmail}
          onLogout={clearSession}
        />
        {page === 'Dashboard' && <DashboardPage request={apiRequest} />}
        {page === 'Pessoas' && <PeopleDatabasePage request={apiRequest} />}
        {page === 'Acoplador' && <AcopladorPage request={apiRequest} />}
        {page === 'Segurados' && <PeoplePage />}
        {page === 'Documentos' && <DocumentsPage />}
      </div>
    </div>
  )
}

export default App
