// Profile pickers shared by Settings and the "Almost set!" welcome screen.
import { ArrowDown, ArrowUp, Plus, X } from 'lucide-react';
import { useId, useMemo, useState, type FormEvent } from 'react';
import { searchCatalog, similarTo, type TaxonomyItem } from '../data/taxonomy';

/**
 * Ordered picker (priority). Type to get suggestions from the catalog (names, abbreviations, keywords) plus similar
 * items, or add anything that isn't listed. With an empty box, the popular options show as quick chips.
 */
export function OrderedMultiSelect({ label, options, catalog = [], value, onChange }: { label: string; options: string[]; catalog?: TaxonomyItem[]; value: string[]; onChange: (v: string[]) => void }) {
  const id = useId();
  const [query, setQuery] = useState('');
  const has = (x: string) => value.some((v) => v.toLowerCase() === x.toLowerCase());
  const add = (x: string) => {
    const v = x.trim();
    if (!v || has(v)) return;
    onChange([...value, v]);
    setQuery('');
  };
  // Matches over the whole catalog (so "Finte" still proposes similar industries when Fintech is already chosen).
  const matches = useMemo(() => searchCatalog(catalog, query), [catalog, query]);
  const found = matches.filter((m) => !has(m.name));
  const similar = useMemo(() => similarTo(catalog, matches, value), [catalog, matches, value]);
  const typed = query.trim();
  const already = matches.filter((m) => has(m.name)).slice(0, 2);
  // "Add “text”" only when the catalog has nothing that matches (or the text is not on the list yet).
  const canAddTyped = Boolean(typed) && matches.length === 0 && !has(typed);
  const move = (i: number, d: -1 | 1) => {
    const next = [...value];
    [next[i], next[i + d]] = [next[i + d], next[i]];
    onChange(next);
  };
  const unselected = options.filter((o) => !value.includes(o));
  return (
    <div>
      <h3 id={`${id}-sel`} style={{ marginBottom: 8 }}>
        Selected {label.toLowerCase()} (priority order)
      </h3>
      {value.length === 0 ? (
        <p className="muted small">None selected. Add at least one below.</p>
      ) : (
        <ol className="ordered" aria-labelledby={`${id}-sel`}>
          {value.map((v, i) => (
            <li key={v}>
              <span className="priority-num" aria-hidden>
                {i + 1}
              </span>
              <span className="name">
                <span className="sr-only">Priority {i + 1}: </span>
                {v}
              </span>
              <button type="button" className="icon-btn" aria-label={`Move ${v} up`} disabled={i === 0} onClick={() => move(i, -1)}>
                <ArrowUp size={16} aria-hidden />
              </button>
              <button type="button" className="icon-btn" aria-label={`Move ${v} down`} disabled={i === value.length - 1} onClick={() => move(i, 1)}>
                <ArrowDown size={16} aria-hidden />
              </button>
              <button type="button" className="icon-btn" aria-label={`Remove ${v}`} onClick={() => onChange(value.filter((x) => x !== v))}>
                <X size={16} aria-hidden />
              </button>
            </li>
          ))}
        </ol>
      )}
      <label htmlFor={`${id}-q`} className="small muted" style={{ display: 'block', margin: '6px 0 6px' }}>
        Add {label.toLowerCase()}: type to search, or pick one below
      </label>
      <input
        id={`${id}-q`}
        className="input"
        style={{ maxWidth: 440 }}
        placeholder={`e.g. ${catalog[0]?.keywords[0] ?? 'type here'}…`}
        value={query}
        autoComplete="off"
        onChange={(e) => setQuery(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.preventDefault();
            add(found[0]?.name ?? typed);
          }
        }}
      />
      {typed ? (
        <div style={{ marginTop: 8 }}>
          <div className="chip-row" role="group" aria-label={`Suggestions for ${typed}`}>
            {found.map((f) => (
              <button key={f.name} type="button" className="chip outline" onClick={() => add(f.name)} aria-label={`Add ${f.name}`}>
                <Plus size={13} aria-hidden /> {f.name}
              </button>
            ))}
            {canAddTyped && (
              <button type="button" className="chip outline" onClick={() => add(typed)} aria-label={`Add “${typed}”`}>
                <Plus size={13} aria-hidden /> Add “{typed}”
              </button>
            )}
          </div>
          {already.length > 0 && (
            <p className="small muted" style={{ margin: '6px 0 0' }}>
              {already.map((m) => m.name).join(', ')} ✓ already on your list
            </p>
          )}
          {similar.length > 0 && (
            <>
              <p className="small muted" style={{ margin: '8px 0 6px' }} id={`${id}-sim`}>
                Similar:
              </p>
              <div className="chip-row" role="group" aria-labelledby={`${id}-sim`}>
                {similar.map((o) => (
                  <button key={o} type="button" className="chip outline" onClick={() => add(o)} aria-label={`Add ${o}`}>
                    <Plus size={13} aria-hidden /> {o}
                  </button>
                ))}
              </div>
            </>
          )}
        </div>
      ) : (
        unselected.length > 0 && (
          <div className="chip-row" role="group" aria-label={`Popular ${label.toLowerCase()}`} style={{ marginTop: 8 }}>
            {unselected.map((o) => (
              <button key={o} type="button" className="chip outline" onClick={() => add(o)} aria-label={`Add ${o}`}>
                <Plus size={13} aria-hidden /> {o}
              </button>
            ))}
          </div>
        )
      )}
    </div>
  );
}

export function CompanyChips({ value, onChange }: { value: string[]; onChange: (v: string[]) => void }) {
  const [draft, setDraft] = useState('');
  const [error, setError] = useState('');
  const id = useId();
  const add = (e?: FormEvent) => {
    e?.preventDefault();
    const v = draft.trim();
    if (!v) {
      setError('Type a company name first.');
      return;
    }
    if (value.some((x) => x.toLowerCase() === v.toLowerCase())) {
      setError(`${v} is already on your list.`);
      return;
    }
    onChange([...value, v]);
    setDraft('');
    setError('');
  };
  return (
    <div>
      <ul className="chip-row" style={{ listStyle: 'none', padding: 0, margin: '0 0 12px' }} aria-label="Target companies">
        {value.map((c) => (
          <li className="chip" key={c}>
            {c}
            <button type="button" className="chip-remove" aria-label={`Remove ${c}`} onClick={() => onChange(value.filter((x) => x !== c))}>
              <X size={14} aria-hidden />
            </button>
          </li>
        ))}
        {value.length === 0 && <li className="muted small">No target companies yet.</li>}
      </ul>
      <div className="composer" style={{ maxWidth: 440 }}>
        <label htmlFor={id} className="sr-only">
          Add a target company
        </label>
        <input
          id={id}
          className="input"
          placeholder="Add a company"
          value={draft}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${id}-err` : undefined}
          onChange={(e) => {
            setDraft(e.target.value);
            setError('');
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              add();
            }
          }}
        />
        <button type="button" className="btn secondary" onClick={() => add()}>
          <Plus size={16} aria-hidden /> Add
        </button>
      </div>
      {error && (
        <p className="field-error" id={`${id}-err`} role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
