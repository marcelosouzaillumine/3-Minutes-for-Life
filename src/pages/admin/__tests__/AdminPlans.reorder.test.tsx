// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { createRoot } from 'react-dom/client';
import { act } from 'react';

const tpl = (id: string, categoryId: string) => ({ id, title: `Plano ${id}`, description: '', themeWord: '', status: 'published', days: 3, categoryId, coverUrl: null, partnerKeyId: null });
const TEMPLATES = [tpl('a', 'c1'), tpl('b', 'c2'), tpl('c', 'c1'), tpl('d', 'c1')];

const reorder = vi.hoisted(() => vi.fn(async (_ids: string[]) => true));
vi.mock('../../../services/FamilyService', async (orig) => {
  const real = await orig<typeof import('../../../services/FamilyService')>();
  return {
    ...real,
    FamilyAdmin: {
      ...real.FamilyAdmin,
      templates: vi.fn(async () => TEMPLATES),
      categories: vi.fn(async () => [{ id: 'c1', name: 'Um', description: '', sortOrder: 1, plans: 3 }, { id: 'c2', name: 'Dois', description: '', sortOrder: 2, plans: 1 }]),
      partners: vi.fn(async () => []),
      kidsSummary: vi.fn(async () => ({})),
      reorderTemplates: reorder,
    },
  };
});

import { PlansStudio } from '../AdminPlans';

const flush = () => act(async () => { await new Promise((r) => setTimeout(r, 0)); });
const drag = (type: string, el: Element) => {
  const ev = new Event(type, { bubbles: true, cancelable: true }) as any;
  ev.dataTransfer = { setData: () => {}, effectAllowed: '', dropEffect: '' };
  el.dispatchEvent(ev);
};

describe('AdminPlans: arrastar e soltar', () => {
  beforeEach(() => reorder.mockClear());

  it('solta um plano sobre outro e grava a ordem de todos', async () => {
    const host = document.createElement('div'); document.body.appendChild(host);
    const root = createRoot(host);
    await act(async () => { root.render(<PlansStudio rows={[]} />); });
    await flush();
    const rows = () => Array.from(host.querySelectorAll('li.studio__row'));
    expect(rows().map((r) => r.textContent)).toEqual(expect.arrayContaining([expect.stringContaining('Plano a')]));
    const [a, , , d] = rows();
    await act(async () => { drag('dragstart', d); });
    await act(async () => { drag('dragover', a); });
    await act(async () => { drag('drop', a); });
    await flush();
    expect(reorder).toHaveBeenCalledWith(['d', 'a', 'b', 'c']);
    expect(rows().map((r) => r.textContent?.match(/Plano (\w)/)?.[1])).toEqual(['d', 'a', 'b', 'c']);
  });

  it('com filtro de categoria, só os planos dela trocam de lugar', async () => {
    const host = document.createElement('div'); document.body.appendChild(host);
    const root = createRoot(host);
    await act(async () => { root.render(<PlansStudio rows={[]} />); });
    await flush();
    const chip = Array.from(host.querySelectorAll('button.fam-chip')).find((b) => b.textContent?.startsWith('Um'))!;
    await act(async () => { (chip as HTMLElement).click(); });
    const rows = () => Array.from(host.querySelectorAll('li.studio__row'));
    expect(rows()).toHaveLength(3);
    await act(async () => { drag('dragstart', rows()[0]); });
    await act(async () => { drag('drop', rows()[2]); }); // a solta sobre d: vai para depois de d
    await flush();
    // vagas da categoria (0, 2, 3) recebem c, d, a; b não sai da posição 1
    expect(reorder).toHaveBeenCalledWith(['c', 'b', 'd', 'a']);
  });
});
