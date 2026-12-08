import { KidsBadge } from './KidsBadge';
import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { illumineAuth } from '../lib/illumine';
import { PlansService, type PlanCategoryGroup, type PlanDetail } from '../services/PlansService';
import '../styles/family.css';

const ORDER_KEY = 'plans.order.v1';
const loadOrder = (): string[] => {
  try { const v = JSON.parse(localStorage.getItem(ORDER_KEY) || '[]'); return Array.isArray(v) ? v : []; } catch { return []; }
};

interface Props {
  onOpen: (devotionalId: string) => void;
}

/** Planos em Explorar, por categoria (Liderança, Casais…). A categoria da família fica na aba Família. */
export function PlanCategories({ onOpen }: Props) {
  const { t } = useTranslation('common');
  const tt = (k: string, d: string, o?: Record<string, unknown>) => t(`plansx.${k}`, { defaultValue: d, ...o });
  const [groups, setGroups] = useState<PlanCategoryGroup[] | null>(null);
  const [filter, setFilter] = useState<string>('all');
  const [openId, setOpenId] = useState<string | null>(null);
  const [detail, setDetail] = useState<PlanDetail | null>(null);
  const [busy, setBusy] = useState(false);
  const [order, setOrder] = useState<string[]>(loadOrder);
  const [organizing, setOrganizing] = useState(false);

  // Ordem escolhida pela pessoa (salva no aparelho); planos sem posição guardada mantêm a ordem original, ao final.
  const sortPlans = <T extends { id: string }>(plans: T[]): T[] => {
    const rank = (id: string) => { const i = order.indexOf(id); return i < 0 ? Number.MAX_SAFE_INTEGER : i; };
    return [...plans].sort((a, b) => rank(a.id) - rank(b.id));
  };
  const move = (plans: { id: string }[], id: string, dir: -1 | 1) => {
    const ids = plans.map((p) => p.id);
    const i = ids.indexOf(id), j = i + dir;
    if (i < 0 || j < 0 || j >= ids.length) return;
    [ids[i], ids[j]] = [ids[j], ids[i]];
    const next = [...ids, ...order.filter((o) => !ids.includes(o))];
    setOrder(next);
    try { localStorage.setItem(ORDER_KEY, JSON.stringify(next)); } catch { /* sem armazenamento */ }
  };

  useEffect(() => {
    if (!illumineAuth.isAuthenticated()) { setGroups([]); return; }
    let alive = true;
    PlansService.list().then((g) => { if (alive) setGroups(g); });
    return () => { alive = false; };
  }, [openId]);

  useEffect(() => {
    if (!openId) { setDetail(null); return; }
    let alive = true;
    PlansService.get(openId).then((d) => { if (alive) setDetail(d); });
    return () => { alive = false; };
  }, [openId]);

  const shown = useMemo(() => (groups ?? []).filter((g) => filter === 'all' || g.id === filter), [groups, filter]);

  if (groups === null) return null;
  if (!groups.length) return <section className="plans"><p className="fam-note">{tt('empty', 'Entre na sua conta para ver os planos de leitura.')}</p></section>;

  if (openId) {
    if (!detail) return <section className="plans"><p className="fam-note">…</p></section>;
    const next = detail.days.find((d) => !d.done);
    const toggle = async () => {
      setBusy(true);
      if (detail.started) await PlansService.stop(detail.id); else await PlansService.start(detail.id);
      setDetail(await PlansService.get(detail.id));
      setBusy(false);
    };
    return (
      <section className="plans">
        <button type="button" className="plans__back" onClick={() => setOpenId(null)}>← {tt('back', 'Planos')}</button>
        {detail.coverUrl && <img className="plans__hero" src={detail.coverUrl} alt="" loading="lazy" />}
        <p className="fam-eyebrow fam-eyebrow--accent">{detail.category}</p>
        <h3 className="plans__title">{detail.title}</h3>
        <p className="plans__desc">{detail.description}</p>
        <p className="plans__progress" aria-live="polite">{tt('progress', '{{done}} de {{total}} dias', { done: detail.daysRead, total: detail.days.length })}</p>
        <ol className="plans__days">
          {detail.days.map((d) => (
            <li key={d.devotionalId}>
              <button
                type="button"
                className={`plans__day${d.done ? ' plans__day--done' : ''}${next === d ? ' plans__day--next' : ''}`}
                onClick={() => { if (!detail.started) PlansService.start(detail.id); onOpen(d.devotionalId); }}
              >
                <span className="plans__day-n">{d.done ? '✓' : d.day}</span>
                <span>{d.title}</span>
                <KidsBadge devotionalId={d.devotionalId} />
              </button>
            </li>
          ))}
        </ol>
        <button type="button" className="fam-link fam-link--muted" disabled={busy} onClick={toggle}>
          {detail.started ? tt('stop', 'Parar este plano') : tt('start', 'Começar este plano')}
        </button>
      </section>
    );
  }

  return (
    <section className="plans">
      {groups.length > 1 && (
        <div className="fam-people" role="tablist">
          <button type="button" className={`fam-chip${filter === 'all' ? ' is-on' : ''}`} onClick={() => setFilter('all')}>{tt('all', 'Todos')}</button>
          {groups.map((g) => (
            <button key={g.id} type="button" className={`fam-chip${filter === g.id ? ' is-on' : ''}`} onClick={() => setFilter(g.id)}>{g.name}</button>
          ))}
        </div>
      )}
      <div className="plans__toolbar">
        <button type="button" className="fam-link" aria-pressed={organizing} onClick={() => setOrganizing((v) => !v)}>
          {organizing ? tt('organizeDone', 'Concluir') : tt('organize', 'Organizar planos')}
        </button>
      </div>
      {shown.map((g) => { const plans = sortPlans(g.plans); return (
        <div key={g.id} className="plans__group">
          <p className="fam-eyebrow">{g.name}</p>
          {g.description && <p className="fam-note">{g.description}</p>}
          <div className="plans__list">
            {plans.map((p, idx) => (
              <div key={p.id} className="plans__item">
                <button type="button" className="plans__card" onClick={() => setOpenId(p.id)}>
                  {p.coverUrl && <img className="plans__cover" src={p.coverUrl} alt="" loading="lazy" />}
                  <strong>{p.title}</strong>
                  <span>{p.description}</span>
                  <em>
                    {p.completed ? tt('done', 'Concluído')
                      : p.started ? tt('progress', '{{done}} de {{total}} dias', { done: p.daysRead, total: p.days })
                      : tt('days', '{{count}} dias', { count: p.days })}
                  </em>
                </button>
                {organizing && (
                  <div className="plans__move">
                    <button type="button" disabled={idx === 0} aria-label={tt('moveUp', 'Mover para cima')} onClick={() => move(plans, p.id, -1)}>▲</button>
                    <button type="button" disabled={idx === plans.length - 1} aria-label={tt('moveDown', 'Mover para baixo')} onClick={() => move(plans, p.id, 1)}>▼</button>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      ); })}
    </section>
  );
}
