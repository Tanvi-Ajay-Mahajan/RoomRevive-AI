import { Link } from 'react-router-dom';
import { useState } from 'react';
import {
  Hammer,
  Wallet,
  Calculator,
  Recycle,
  Wrench,
  Camera,
  FileDown,
  ArrowRight,
  Menu,
  X,
  Sparkles,
  Leaf,
  ShieldCheck,
} from 'lucide-react';
import { LinkButton } from '@/components/ui';

const HERO_BEFORE =
  'https://images.pexels.com/photos/41329771/pexels-photo-41329771.jpeg?auto=compress&cs=tinysrgb&h=650&w=940';
const HERO_AFTER =
  'https://images.pexels.com/photos/17840530/pexels-photo-17840530.jpeg?auto=compress&cs=tinysrgb&h=650&w=940';
const SECTION_IMG =
  'https://images.pexels.com/photos/15867424/pexels-photo-15867424.png?auto=compress&cs=tinysrgb&h=650&w=940';

const features = [
  {
    icon: Sparkles,
    title: 'AI Room Analysis',
    description:
      'Upload photos of your room and get a structured breakdown of furniture, lighting and colours — with everything editable by you.',
  },
  {
    icon: Wallet,
    title: 'Budget Optimisation',
    description:
      'Enter your budget and the planner picks the best combination of improvements you can actually afford, with clear reasons for every rejection.',
  },
  {
    icon: Calculator,
    title: 'Material Calculator',
    description:
      'Real formulas for paint, tiles, wallpaper and more — quantity, wastage and cost estimates based on your confirmed measurements.',
  },
  {
    icon: Recycle,
    title: 'Reuse Before Buying',
    description:
      'Repaint that old table, reposition the cupboard, change the handles. See how much you save by keeping what you already own.',
  },
  {
    icon: Wrench,
    title: 'DIY Guides',
    description:
      'Step-by-step, beginner-friendly task instructions with tools, materials, duration and safety notes. Track progress as you go.',
  },
  {
    icon: FileDown,
    title: 'PDF Renovation Report',
    description:
      'One downloadable report with your plan, calculations, budget results, tasks and expenses — ready to print or share.',
  },
];

const steps = [
  {
    icon: Camera,
    step: 'Step 1',
    title: 'Describe your room',
    description:
      'Enter the type, dimensions, your budget and preferences, then add 2–4 photographs from different angles.',
  },
  {
    icon: Sparkles,
    step: 'Step 2',
    title: 'Review the AI analysis',
    description:
      'RoomRevive identifies what it sees — furniture, windows, lighting — and you confirm or correct every detail.',
  },
  {
    icon: Wallet,
    step: 'Step 3',
    title: 'Plan within budget',
    description:
      'Compare three design concepts, calculate materials, and get an optimised spending plan that fits your budget.',
  },
  {
    icon: Hammer,
    step: 'Step 4',
    title: 'Renovate and track',
    description:
      'Follow the DIY guide, log expenses, upload progress photos and watch your room come back to life.',
  },
];

const reuseBenefits = [
  'Repaint and reposition instead of replace — furniture you already own stays out of the landfill and inside your budget.',
  'Small changes like handles, hinges and hardware can make a cupboard look new at a fraction of replacement cost.',
  'The planner always weighs a reuse option before suggesting a purchase, and shows the estimated savings.',
];

export function Landing() {
  const [menuOpen, setMenuOpen] = useState(false);

  const links = [
    { href: '#features', label: 'Features' },
    { href: '#how-it-works', label: 'How It Works' },
    { href: '#about', label: 'About' },
  ];

  return (
    <div className="min-h-screen bg-cream">
      {/* Header */}
      <header className="sticky top-0 z-40 border-b border-neutral-100/70 bg-cream/90 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4 sm:px-6">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary-700 text-white">
              <Hammer className="h-5 w-5" />
            </span>
            <span className="font-display text-lg font-semibold text-charcoal-900">
              RoomRevive AI
            </span>
          </div>
          <nav className="hidden items-center gap-8 md:flex">
            {links.map((l) => (
              <a
                key={l.href}
                href={l.href}
                className="text-sm font-medium text-charcoal-600 transition-colors hover:text-primary-700"
              >
                {l.label}
              </a>
            ))}
            <Link to="/login" className="text-sm font-medium text-charcoal-600 hover:text-primary-700">
              Login
            </Link>
            <LinkButton to="/register">Get Started</LinkButton>
          </nav>
          <button
            className="rounded-lg p-2 text-charcoal-700 hover:bg-neutral-100 md:hidden"
            onClick={() => setMenuOpen((v) => !v)}
            aria-label="Toggle navigation"
          >
            {menuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
        {menuOpen && (
          <div className="border-t border-neutral-100 bg-cream px-4 pb-4 pt-2 md:hidden">
            {links.map((l) => (
              <a
                key={l.href}
                href={l.href}
                onClick={() => setMenuOpen(false)}
                className="block rounded-lg px-2 py-2.5 text-sm font-medium text-charcoal-700 hover:bg-neutral-100"
              >
                {l.label}
              </a>
            ))}
            <div className="mt-2 flex gap-3">
              <LinkButton to="/login" variant="secondary" className="flex-1">
                Login
              </LinkButton>
              <LinkButton to="/register" className="flex-1">
                Get Started
              </LinkButton>
            </div>
          </div>
        )}
      </header>

      <main>
        {/* Hero */}
        <section className="mx-auto max-w-6xl px-4 pb-16 pt-12 sm:px-6 sm:pt-16 lg:pt-20">
          <div className="grid items-center gap-12 lg:grid-cols-2">
            <div>
              <span className="inline-flex items-center gap-2 rounded-full bg-primary-50 px-3.5 py-1.5 text-xs font-medium text-primary-800">
                <Leaf className="h-3.5 w-3.5" />
                Renovate smarter. Waste less.
              </span>
              <h1 className="mt-5 font-display text-4xl font-semibold text-charcoal-900 sm:text-5xl">
                Transform Your Room. Not Your Budget.
              </h1>
              <p className="mt-5 max-w-lg text-base text-charcoal-600">
                AI-powered room renovation planning that turns your existing space
                into something beautiful and affordable.
              </p>
              <div className="mt-8 flex flex-wrap gap-3">
                <LinkButton to="/register" className="px-6 py-3">
                  Start Your Makeover
                  <ArrowRight className="h-4 w-4" />
                </LinkButton>
                <a
                  href="#features"
                  className="inline-flex items-center justify-center rounded-xl border border-neutral-200 bg-white px-6 py-3 text-sm font-medium text-charcoal-800 shadow-sm transition-colors hover:bg-neutral-50"
                >
                  Explore Features
                </a>
              </div>
              <div className="mt-8 flex items-center gap-2 text-xs text-neutral-500">
                <ShieldCheck className="h-4 w-4 text-primary-600" />
                Your photos stay private. AI suggestions are always editable by you.
              </div>
            </div>
            <div className="relative">
              <div className="grid grid-cols-2 gap-4">
                <figure className="overflow-hidden rounded-2xl shadow-soft">
                  <img
                    src={HERO_BEFORE}
                    alt="A plain, empty room before renovation"
                    className="h-64 w-full object-cover sm:h-80"
                    loading="eager"
                  />
                  <figcaption className="bg-white px-3 py-2 text-xs font-medium text-neutral-500">
                    Before
                  </figcaption>
                </figure>
                <figure className="mt-8 overflow-hidden rounded-2xl shadow-soft">
                  <img
                    src={HERO_AFTER}
                    alt="The same style of room after a warm, budget-friendly renovation"
                    className="h-64 w-full object-cover sm:h-80"
                    loading="eager"
                  />
                  <figcaption className="bg-white px-3 py-2 text-xs font-medium text-primary-700">
                    After
                  </figcaption>
                </figure>
              </div>
            </div>
          </div>
        </section>

        {/* Features */}
        <section id="features" className="bg-sand/60 py-20">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="max-w-2xl">
              <h2 className="font-display text-3xl font-semibold text-charcoal-900">
                Everything a real renovation needs
              </h2>
              <p className="mt-3 text-base text-charcoal-600">
                Not just pretty pictures. RoomRevive plans the practical side:
                quantities, costs, effort and what to keep.
              </p>
            </div>
            <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {features.map((f) => (
                <div
                  key={f.title}
                  className="rounded-2xl border border-neutral-100 bg-white p-6 shadow-sm transition-shadow hover:shadow-lifted"
                >
                  <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary-50 text-primary-700">
                    <f.icon className="h-5 w-5" />
                  </span>
                  <h3 className="mt-4 font-display text-lg font-semibold text-charcoal-900">
                    {f.title}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-charcoal-600">
                    {f.description}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* How it works */}
        <section id="how-it-works" className="py-20">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="max-w-2xl">
              <h2 className="font-display text-3xl font-semibold text-charcoal-900">
                How It Works
              </h2>
              <p className="mt-3 text-base text-charcoal-600">
                From four photographs to a complete, affordable renovation plan.
              </p>
            </div>
            <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {steps.map((s, i) => (
                <div key={s.title} className="relative rounded-2xl bg-white p-6 shadow-sm">
                  <span className="text-xs font-semibold uppercase tracking-wide text-primary-700">
                    {s.step}
                  </span>
                  <s.icon className="mt-4 h-8 w-8 text-charcoal-700" />
                  <h3 className="mt-3 font-display text-base font-semibold text-charcoal-900">
                    {s.title}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-charcoal-600">
                    {s.description}
                  </p>
                  {i < steps.length - 1 && (
                    <ArrowRight className="absolute -right-3 top-1/2 hidden h-4 w-4 -translate-y-1/2 text-neutral-300 lg:block" />
                  )}
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Reuse + budget */}
        <section id="about" className="bg-sand/60 py-20">
          <div className="mx-auto grid max-w-6xl items-center gap-12 px-4 sm:px-6 lg:grid-cols-2">
            <figure className="overflow-hidden rounded-2xl shadow-soft">
              <img
                src={SECTION_IMG}
                alt="A cozy, warm living room renovated on a budget"
                className="h-72 w-full object-cover sm:h-96"
                loading="lazy"
              />
            </figure>
            <div>
              <h2 className="font-display text-3xl font-semibold text-charcoal-900">
                The cheapest item on your shopping list is the one you already own
              </h2>
              <ul className="mt-6 space-y-4">
                {reuseBenefits.map((b) => (
                  <li key={b} className="flex gap-3 text-sm leading-relaxed text-charcoal-600">
                    <Recycle className="mt-0.5 h-4 w-4 shrink-0 text-primary-600" />
                    {b}
                  </li>
                ))}
              </ul>
              <p className="mt-6 rounded-xl bg-primary-50 p-4 text-sm leading-relaxed text-primary-900">
                Every plan is built around a hard budget limit. When something does
                not fit, the optimiser tells you exactly why — and what it would take
                to fit it.
              </p>
            </div>
          </div>
        </section>

        {/* CTA */}
        <section className="py-20">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="rounded-3xl bg-primary-800 px-8 py-14 text-center shadow-lifted">
              <h2 className="font-display text-3xl font-semibold text-white">
                Ready to revive your room?
              </h2>
              <p className="mx-auto mt-3 max-w-xl text-sm text-primary-100">
                Create a free account, add your room details and photographs, and
                get a renovation plan built around your actual budget.
              </p>
              <LinkButton
                to="/register"
                className="mt-8 bg-white px-6 py-3 text-primary-800 hover:bg-primary-50"
              >
                Start Your Makeover
                <ArrowRight className="h-4 w-4" />
              </LinkButton>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-neutral-100 bg-white">
        <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
          <div className="flex flex-col items-start justify-between gap-8 sm:flex-row">
            <div className="flex items-center gap-2.5">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary-700 text-white">
                <Hammer className="h-5 w-5" />
              </span>
              <div>
                <p className="font-display text-base font-semibold text-charcoal-900">
                  RoomRevive AI
                </p>
                <p className="text-xs text-neutral-500">
                  Budget-constrained renovation planning with AI
                </p>
              </div>
            </div>
            <div className="text-sm text-neutral-500">
              <p className="font-medium text-charcoal-700">Contact</p>
              <p className="mt-1">hello@roomrevive.app</p>
            </div>
          </div>
          <p className="mt-8 text-xs text-neutral-400">
            RoomRevive AI — a final-year engineering project. AI suggestions are
            estimates, not construction drawings. Always confirm measurements
            manually and consult professionals for structural, electrical or
            plumbing concerns.
          </p>
        </div>
      </footer>
    </div>
  );
}
