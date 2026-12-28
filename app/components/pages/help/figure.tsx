import {
  Bell,
  Calculator,
  Camera,
  ChartNoAxesCombined,
  Check,
  ChevronDown,
  ChevronUp,
  Circle,
  CircleUser,
  ClipboardPaste,
  Copy,
  Download,
  EyeOff,
  GripVertical,
  Keyboard,
  Languages,
  Link,
  ListChecks,
  ListCollapse,
  ListPlus,
  ListTree,
  Lock,
  LockKeyhole,
  LucideIcon,
  Mic,
  Palette,
  Pin,
  Plus,
  Redo2,
  ScanText,
  Search,
  Settings,
  Sparkles,
  SpellCheck,
  Trash,
  Type,
  Undo2,
  UserPlus,
} from 'lucide-react'
import { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'

import {
  FinancePreview,
  HealthPreview,
  NotePreview,
  TaskPreview,
} from '~/components/base/preview-card'
import { settings } from '~/components/layouts/sidebar'
import { navs } from '~/lib/constants/navigation'
import { cn } from '~/lib/utils/shadcn'

import { THelpSection } from './type'

// Static look-alikes of the parts of the app each section names, built from
// the same icons and labels, so they follow the theme and the language. Keep
// them in step with the components they copy (named next to each part).

type TControl = { icon: LucideIcon; label: string }

type TButton = { icon?: LucideIcon; label: string; primary?: boolean }

const Frame = ({
  children,
  className,
}: {
  children: ReactNode
  className?: string
}) => (
  <div
    aria-hidden
    className={cn(
      'glass-surface grid w-full justify-items-start gap-4 rounded-xl border p-4',
      className,
    )}
  >
    {children}
  </div>
)

const ButtonRow = ({ children }: { children: ReactNode }) => (
  <div className="flex w-full flex-wrap items-center gap-2">{children}</div>
)

// A labelled button (`base/button`).
const MockButton = ({ icon: Icon, label, primary }: TButton) => (
  <span
    className={cn(
      'inline-flex h-9 w-fit items-center gap-2 rounded-md border px-4 text-sm font-medium shadow-xs',
      primary
        ? 'glass-surface glass-primary text-primary-foreground'
        : 'glass-surface',
    )}
  >
    {Icon && <Icon className="size-4" />}
    {label}
  </span>
)

// What each icon does.
const Legend = ({
  controls,
  columns = 3,
}: {
  controls: TControl[]
  columns?: 2 | 3
}) => (
  <ul
    className={cn(
      'grid w-full grid-cols-2 gap-x-4 gap-y-1.5 text-sm',
      columns === 3 && 'sm:grid-cols-3',
    )}
  >
    {controls.map(({ icon: Icon, label }) => (
      <li
        key={label}
        className="flex items-center gap-2"
      >
        <Icon className="size-4 shrink-0 text-muted-foreground" />
        {label}
      </li>
    ))}
  </ul>
)

// The icon bar above an item (`base/action`), with what each icon does.
const IconBar = ({ controls }: { controls: TControl[] }) => (
  <div className="grid w-full gap-3">
    <div className="flex gap-1">
      {controls.map(({ icon: Icon, label }) => (
        <span
          key={label}
          className="flex h-8 min-w-0 flex-1 items-center justify-center rounded-full border bg-accent text-muted-foreground"
        >
          <Icon className="size-4" />
        </span>
      ))}
    </div>
    <Legend controls={controls} />
  </div>
)

// A dropdown menu (the account menu, the Gemini menu).
const MockMenu = ({
  label,
  items,
  className,
}: {
  label?: ReactNode
  items: TControl[]
  className?: string
}) => (
  <div
    className={cn(
      'glass-surface grid min-w-56 gap-0.5 rounded-md border p-1 text-sm shadow-md',
      className,
    )}
  >
    {label && (
      <span className="px-2 py-1.5 text-xs text-muted-foreground">{label}</span>
    )}
    {items.map(({ icon: Icon, label: itemLabel }) => (
      <span
        key={itemLabel}
        className="flex items-center gap-2 rounded-sm px-2 py-1.5"
      >
        <Icon className="size-4 shrink-0 text-muted-foreground" />
        {itemLabel}
      </span>
    ))}
  </div>
)

const StartFigure = () => {
  const { t } = useTranslation()
  const pages = navs(t)
  return (
    <Frame>
      <div className="grid w-full gap-4 sm:grid-cols-[auto_minmax(0,1fr)] sm:items-start">
        {/* Desktop side menu (`layouts/navbar/side-menu`) */}
        <div className="grid w-44 gap-1 rounded-xl border bg-background p-2 text-sm">
          <span className="px-2 pb-1 text-xs text-muted-foreground">
            {t('help.sample.computer')}
          </span>
          {pages.map(({ name, icon: Icon }, index) => (
            <span
              key={name}
              className={cn(
                'flex items-center gap-2 rounded-md px-2 py-1.5',
                index === 0 && 'bg-accent font-medium',
              )}
            >
              {Icon && <Icon className="size-4" />}
              {name}
            </span>
          ))}
          <span className="mt-1 flex items-center gap-2 rounded-md px-2 py-1.5 text-muted-foreground">
            <Search className="size-4" />
            {t('navigation.search.placeholder')}
          </span>
          <span className="flex items-center gap-2 rounded-md px-2 py-1.5 text-muted-foreground">
            <Bell className="size-4" />
            {t('notifications.title')}
          </span>
        </div>
        {/* Phone tabs (`layouts/navbar`) */}
        <div className="grid max-w-full gap-1">
          <span className="px-1 text-xs text-muted-foreground">
            {t('help.sample.phone')}
          </span>
          <div className="flex max-w-full items-center gap-1.5">
            <div className="flex min-w-0 gap-0.5 rounded-full border bg-background p-1 text-[0.65rem]">
              {pages.map(({ name, icon: Icon }, index) => (
                <span
                  key={name}
                  className={cn(
                    'flex min-w-12 flex-col items-center gap-0.5 rounded-full px-2 py-1',
                    index === 0 && 'bg-accent font-medium',
                  )}
                >
                  {Icon && <Icon className="size-4" />}
                  {name}
                </span>
              ))}
            </div>
            <span className="flex size-10 shrink-0 items-center justify-center rounded-full border bg-background text-muted-foreground">
              <Search className="size-4" />
            </span>
          </div>
        </div>
      </div>
      <ButtonRow>
        <MockButton
          icon={Download}
          label={t('install.button')}
        />
        {/* `base/save-status` */}
        <span className="inline-flex h-9 items-center gap-1 text-xs text-muted-foreground">
          <Check className="size-3" />
          {t('form.status.saved')}
        </span>
      </ButtonRow>
    </Frame>
  )
}

const NotesFigure = () => {
  const { t } = useTranslation()
  return (
    <Frame>
      <MockButton
        primary
        label={t('notes.add')}
      />
      <IconBar
        controls={[
          { icon: Trash, label: t('actions.delete') },
          { icon: UserPlus, label: t('actions.share') },
          { icon: Undo2, label: t('actions.undo') },
          { icon: Redo2, label: t('actions.redo') },
          { icon: Type, label: t('notes.formatting.toggle') },
          { icon: Sparkles, label: t('notes.ai.menu') },
          { icon: Palette, label: t('actions.cardStyle') },
          { icon: Pin, label: t('actions.pin') },
        ]}
      />
      <NotePreview />
    </Frame>
  )
}

const TasksFigure = () => {
  const { t } = useTranslation()
  return (
    <Frame>
      <MockButton
        primary
        label={t('tasks.add')}
      />
      <IconBar
        controls={[
          { icon: Trash, label: t('actions.delete') },
          { icon: UserPlus, label: t('actions.share') },
          { icon: ListChecks, label: t('actions.checkAll') },
          { icon: Undo2, label: t('actions.undo') },
          { icon: Redo2, label: t('actions.redo') },
          { icon: Sparkles, label: t('notes.ai.menu') },
          { icon: Palette, label: t('actions.cardStyle') },
          { icon: Pin, label: t('actions.pin') },
        ]}
      />
      {/* An item and the add-item field (`pages/task-detail/form`) */}
      <div className="grid w-full gap-2 text-sm">
        <div className="grid w-full max-w-72 gap-2">
          <span className="flex h-9 items-center gap-2 rounded-md border bg-background px-3">
            <GripVertical className="size-4 shrink-0 text-muted-foreground" />
            <Circle className="size-4 shrink-0 text-muted-foreground" />
            <span className="flex-1 truncate">
              {t('landing.preview.task.items.2')}
            </span>
            <span className="flex gap-1 text-muted-foreground">
              <ChevronUp className="size-4" />
              <ChevronDown className="size-4" />
              <Trash className="size-4 text-destructive" />
            </span>
          </span>
          <span className="flex h-9 items-center gap-2 rounded-md border bg-background px-3 text-muted-foreground">
            <Plus className="size-4" />
            {t('tasks.form.placeholder.label')}
          </span>
        </div>
        <Legend
          columns={2}
          controls={[
            { icon: GripVertical, label: t('help.sample.arrange') },
            { icon: ChevronUp, label: t('actions.moveUp') },
            { icon: ChevronDown, label: t('actions.moveDown') },
            { icon: Trash, label: t('actions.deleteItem') },
          ]}
        />
      </div>
      <TaskPreview />
    </Frame>
  )
}

const FinancesFigure = () => {
  const { t } = useTranslation()
  return (
    <Frame>
      <ButtonRow>
        <MockButton
          primary
          label={t('finances.add')}
        />
        <MockButton
          icon={Plus}
          label={t('finances.entry.add')}
        />
        <MockButton
          icon={Sparkles}
          label={t('finances.quickAdd.gemini')}
        />
        <MockButton
          icon={Calculator}
          label={t('finances.calculator.open')}
        />
        {/* Entries / Analysis (`base/segmented`) */}
        <div className="inline-flex w-fit rounded-full border bg-muted/60 p-0.5 text-xs">
          <span className="rounded-full bg-background px-3 py-1 font-medium shadow-xs">
            {t('finances.view.entries')}
          </span>
          <span className="px-3 py-1 text-muted-foreground">
            {t('finances.view.analysis')}
          </span>
        </div>
      </ButtonRow>
      <FinancePreview />
    </Frame>
  )
}

const HealthFigure = () => {
  const { t } = useTranslation()
  return (
    <Frame>
      <ButtonRow>
        <MockButton
          icon={Plus}
          label={t('health.form.add')}
        />
        <MockButton
          icon={Plus}
          label={t('health.reminders.add')}
        />
        <MockButton
          icon={Plus}
          label={t('health.medications.add')}
        />
      </ButtonRow>
      <HealthPreview />
    </Frame>
  )
}

const SearchFigure = () => {
  const { t } = useTranslation()
  return (
    <Frame>
      {/* `layouts/navbar/search` */}
      <span className="flex h-10 w-full max-w-sm items-center gap-2 rounded-full border bg-background px-3.5 text-sm text-muted-foreground">
        <Search className="size-4" />
        <span className="flex-1">{t('navigation.search.placeholder')}</span>
        <kbd className="rounded border bg-muted px-1.5 py-0.5 font-sans text-[0.7rem]">
          Ctrl K
        </kbd>
      </span>
    </Frame>
  )
}

const SharingFigure = () => {
  const { t } = useTranslation()
  const email = t('help.sample.email')
  return (
    <Frame>
      <div className="grid w-full max-w-sm gap-3">
        {/* `base/share` */}
        <div className="grid gap-2 rounded-md border bg-background p-3 text-sm">
          <span className="flex items-center gap-2 rounded-md border px-3 py-2 text-muted-foreground">
            <span className="flex-1 truncate">
              catatsaja.ardeman.com/notes/…
            </span>
            <Copy className="size-4" />
          </span>
          <span className="flex items-center gap-2 px-1 py-1">
            <CircleUser className="size-5 text-muted-foreground" />
            <span className="min-w-0 flex-1 truncate">{email}</span>
            <span className="rounded-md border px-2 py-1 text-xs">
              {t('form.permissions.readOnly')}
            </span>
          </span>
        </div>
        <IconBar
          controls={[
            { icon: UserPlus, label: t('actions.share') },
            { icon: EyeOff, label: t('actions.unlink') },
          ]}
        />
      </div>
    </Frame>
  )
}

const EncryptionFigure = () => {
  const { t } = useTranslation()
  return (
    <Frame>
      <ButtonRow>
        {/* The account menu (`layouts/navbar`) */}
        <MockMenu
          label={t('navigation.userMenu')}
          items={[
            { icon: Settings, label: t('navigation.settings') },
            { icon: Lock, label: t('encryption.settings.lock') },
          ]}
        />
        <MockButton
          icon={LockKeyhole}
          label={t('encryption.settings.turnOn')}
        />
      </ButtonRow>
    </Frame>
  )
}

const GeminiFigure = () => {
  const { t } = useTranslation()
  return (
    <Frame className="justify-items-stretch sm:grid-cols-2">
      {/* `pages/note-detail/ai-helpers` */}
      <MockMenu
        className="w-full min-w-0"
        label={
          <span className="flex items-center gap-2">
            <Sparkles className="size-4" />
            {t('help.sample.noteGemini')}
          </span>
        }
        items={[
          { icon: Mic, label: t('notes.ai.dictate') },
          { icon: Camera, label: t('notes.ai.photo') },
          { icon: Link, label: t('notes.ai.link') },
          { icon: ChartNoAxesCombined, label: t('notes.ai.analyse.action') },
          { icon: ListCollapse, label: t('notes.ai.summarise.action') },
          { icon: SpellCheck, label: t('notes.ai.tidy.action') },
          { icon: Languages, label: t('notes.ai.translate.action') },
          { icon: ListChecks, label: t('notes.ai.checklist.action') },
        ]}
      />
      {/* `pages/task-detail/ai-helpers` */}
      <MockMenu
        className="w-full min-w-0"
        label={
          <span className="flex items-center gap-2">
            <Sparkles className="size-4" />
            {t('help.sample.taskGemini')}
          </span>
        }
        items={[
          { icon: Mic, label: t('tasks.ai.dictate') },
          { icon: Camera, label: t('tasks.ai.photo') },
          { icon: Link, label: t('tasks.ai.link') },
          { icon: ClipboardPaste, label: t('tasks.ai.fromText.action') },
          { icon: ListTree, label: t('tasks.ai.breakDown.action') },
          { icon: ListPlus, label: t('tasks.ai.suggest.action') },
          { icon: Languages, label: t('tasks.ai.translate.action') },
        ]}
      />
      {/* `pages/finance-detail/quick-add` */}
      <MockMenu
        className="w-full min-w-0"
        label={
          <span className="flex items-center gap-2">
            <Sparkles className="size-4" />
            {t('help.sample.bookGemini')}
          </span>
        }
        items={[
          { icon: ScanText, label: t('finances.receipt.scan') },
          { icon: Keyboard, label: t('finances.quickAdd.type') },
        ]}
      />
    </Frame>
  )
}

const SettingsFigure = () => {
  const { t } = useTranslation()
  return (
    <Frame>
      {/* `layouts/sidebar` */}
      <MockMenu
        label={t('navigation.settings')}
        items={settings(t).map(({ icon, name }) => ({ icon, label: name }))}
      />
    </Frame>
  )
}

export const figures: Partial<Record<THelpSection, () => ReactNode>> = {
  start: StartFigure,
  notes: NotesFigure,
  tasks: TasksFigure,
  finances: FinancesFigure,
  health: HealthFigure,
  search: SearchFigure,
  sharing: SharingFigure,
  encryption: EncryptionFigure,
  gemini: GeminiFigure,
  settings: SettingsFigure,
}
