import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useRequest } from '../../auth.jsx';
import { useAction, useResource, useTitle } from '../../lib/hooks.js';
import { formatMoment, PHASE_LABEL } from '../../lib/format.js';
import {
  focusFirstError,
  hasErrors,
  quotaValue,
  validateCampaignDraft,
  validateCampaignPublish,
} from '../../lib/validate.js';
import { Field, FieldError, FormMessage } from '../../components/Field.jsx';
import { Loadable } from '../../components/State.jsx';
import CampaignView from '../../components/CampaignView.jsx';

// C3 — create the campaign: Save as Draft, Preview Campaign, Publish Campaign
// (docs/api/04-campaign.md). Also closes applications, which C9 needs.
export default function CampaignEditor() {
  useTitle('Campaign setup');
  const res = useResource('/api/campaign/draft');
  return (
    <div className="page">
      <header className="page-head">
        <p className="eyebrow">Executive · Step 1</p>
        <h1>Campaign setup</h1>
        <p className="lead">
          Students see the published version. Save as Draft keeps unfinished changes; Publish
          Campaign checks every field and dates, then publishes.
        </p>
      </header>
      <Loadable res={res} what="the campaign draft">
        {({ campaign }) => <CampaignForm key={campaign.publishedAt} initial={campaign} />}
      </Loadable>
    </div>
  );
}

const toForm = (c) => ({
  name: c.name ?? '',
  hostClub: c.hostClub ?? '',
  description: c.description ?? '',
  opensOn: c.opensOn ?? '',
  closesOn: c.closesOn ?? '',
  interviewDate: c.interviewDate ?? '',
  instructions: c.instructions ?? '',
  departments: (c.departments ?? []).map((d) => ({
    id: d.id ?? null,
    name: d.name ?? '',
    positions: (d.positions ?? []).map((p) => ({
      id: p.id ?? null,
      title: p.title ?? '',
      quota: p.quota == null ? '' : String(p.quota),
      description: p.description ?? '',
      requirements: p.requirements ?? '',
    })),
  })),
});

const toBody = (v) => ({
  ...v,
  departments: v.departments.map((d) => ({
    ...d,
    positions: d.positions.map((p) => {
      const q = quotaValue(p.quota);
      return { ...p, quota: Number.isNaN(q) ? p.quota : q };
    }),
  })),
});

const emptyPosition = () => ({ id: null, title: '', quota: '', description: '', requirements: '' });
const emptyDepartment = () => ({ id: null, name: '', positions: [emptyPosition()] });

function CampaignForm({ initial }) {
  const request = useRequest();
  const { busy, run } = useAction();
  const [meta, setMeta] = useState({
    phase: initial.phase,
    publishedAt: initial.publishedAt,
    draftSavedAt: initial.draftSavedAt,
    hasUnpublishedChanges: initial.hasUnpublishedChanges,
  });
  const [values, setValues] = useState(() => toForm(initial));
  const [errors, setErrors] = useState({});
  const [mode, setMode] = useState(null); // which check runs on change: 'draft' | 'publish'
  const [message, setMessage] = useState(null); // { kind, text }
  const [preview, setPreview] = useState(false);
  const locked = meta.phase === 'confirmed';

  const recheck = (next) => {
    if (mode === 'publish') setErrors(validateCampaignPublish(next));
    else if (mode === 'draft') setErrors(validateCampaignDraft(next));
  };
  const update = (fn) => {
    const next = fn(structuredClone(values));
    setValues(next);
    recheck(next);
  };
  const setField = (k) => (e) => update((v) => ({ ...v, [k]: e.target.value }));
  const setDept = (i, k) => (e) =>
    update((v) => {
      v.departments[i][k] = e.target.value;
      return v;
    });
  const setPos = (i, j, k) => (e) =>
    update((v) => {
      v.departments[i].positions[j][k] = e.target.value;
      return v;
    });

  const applyAnswer = (campaign) => {
    setMeta({
      phase: campaign.phase,
      publishedAt: campaign.publishedAt,
      draftSavedAt: campaign.draftSavedAt,
      hasUnpublishedChanges: campaign.hasUnpublishedChanges,
    });
    setValues(toForm(campaign)); // new rows get their ids from the API
  };

  const send = async (kind) => {
    if (busy) return;
    setMessage(null);
    setMode(kind);
    const errs =
      kind === 'publish' ? validateCampaignPublish(values) : validateCampaignDraft(values);
    setErrors(errs);
    if (hasErrors(errs)) {
      setMessage({
        kind: 'error',
        text:
          kind === 'publish'
            ? `The campaign cannot be published yet: ${Object.keys(errs).length} field(s) need attention.`
            : 'Some fields need attention before saving.',
      });
      focusFirstError(errs);
      return;
    }
    await run(async () => {
      try {
        const path = kind === 'publish' ? '/api/campaign/publish' : '/api/campaign/draft';
        const { campaign } = await request(path, {
          method: kind === 'publish' ? 'POST' : 'PUT',
          body: toBody(values),
        });
        applyAnswer(campaign);
        setErrors({});
        setMode(null);
        setMessage({
          kind: 'success',
          text:
            kind === 'publish'
              ? `Published ${formatMoment(campaign.publishedAt)}. Students now see this version.`
              : `Draft saved ${formatMoment(campaign.draftSavedAt)}. Students still see the published version.`,
        });
      } catch (e) {
        if (e.status === 400) {
          setErrors(e.details);
          setMessage({ kind: 'error', text: e.message });
          focusFirstError(e.details);
        } else if (e.code === 'POSITION_IN_USE') {
          setMessage({ kind: 'error', text: `${e.message} ${Object.values(e.details).join(' ')}` });
        } else {
          setMessage({ kind: 'error', text: e.message });
        }
      }
    });
  };

  const closeApplications = async () => {
    if (busy) return;
    setMessage(null);
    await run(async () => {
      try {
        const { campaign } = await request('/api/campaign/close', { method: 'POST' });
        setMeta((m) => ({ ...m, phase: campaign.phase }));
        setMessage({
          kind: 'success',
          text: 'Applications are closed. New applications are refused; the schedule can now be confirmed.',
        });
      } catch (e) {
        setMessage({ kind: 'error', text: e.message });
      }
    });
  };

  const err = (k) => errors[k];

  return (
    <>
      <section className="panel status-bar" aria-labelledby="status-title">
        <h2 id="status-title">Status</h2>
        <p className={`phase phase-${meta.phase}`}>{PHASE_LABEL[meta.phase]}</p>
        <p>
          Last published {formatMoment(meta.publishedAt)}.{' '}
          {meta.hasUnpublishedChanges
            ? `Draft saved ${formatMoment(meta.draftSavedAt)} with changes not published yet.`
            : 'The draft is the same as the published version.'}
        </p>
        {meta.phase === 'open' ? (
          <div className="actions">
            <button type="button" onClick={closeApplications} disabled={busy}>
              Close applications
            </button>
          </div>
        ) : null}
        {locked ? (
          <p className="notice">The interview schedule is confirmed: the campaign is read-only.</p>
        ) : null}
      </section>

      <FormMessage kind={message?.kind}>{message?.text}</FormMessage>

      <form
        className="form"
        onSubmit={(e) => {
          e.preventDefault();
          send('publish');
        }}
        noValidate
      >
        <fieldset className="plain" disabled={locked}>
          <legend className="visually-hidden">Campaign</legend>
          <section className="panel" aria-labelledby="details-title">
            <h2 id="details-title">Campaign details</h2>
            <div className="fields">
              <Field
                id="c-name"
                name="name"
                label="Campaign name"
                value={values.name}
                onChange={setField('name')}
                error={err('name')}
              />
              <Field
                id="c-host"
                name="hostClub"
                label="Host club"
                value={values.hostClub}
                onChange={setField('hostClub')}
                error={err('hostClub')}
              />
              <Field
                id="c-description"
                name="description"
                label="Description"
                as="textarea"
                rows={4}
                className="wide"
                value={values.description}
                onChange={setField('description')}
                error={err('description')}
              />
            </div>
          </section>

          <section className="panel" aria-labelledby="dates-title">
            <h2 id="dates-title">Dates</h2>
            <div className="fields three">
              <Field
                id="c-opens"
                name="opensOn"
                label="Applications open"
                type="date"
                value={values.opensOn}
                onChange={setField('opensOn')}
                error={err('opensOn')}
              />
              <Field
                id="c-closes"
                name="closesOn"
                label="Applications close"
                type="date"
                value={values.closesOn}
                onChange={setField('closesOn')}
                error={err('closesOn')}
              />
              <Field
                id="c-interview"
                name="interviewDate"
                label="Interview day"
                type="date"
                value={values.interviewDate}
                onChange={setField('interviewDate')}
                error={err('interviewDate')}
              />
            </div>
            <Field
              id="c-instructions"
              name="instructions"
              label="Application instructions"
              as="textarea"
              rows={4}
              value={values.instructions}
              onChange={setField('instructions')}
              error={err('instructions')}
            />
          </section>

          <section className="panel" aria-labelledby="departments-title">
            <h2 id="departments-title">Departments and positions</h2>
            <FieldError id="c-departments" error={err('departments')} />
            {values.departments.length === 0 ? (
              <p className="state state-empty">
                No departments yet. Add a department, then its positions.
              </p>
            ) : null}
            {values.departments.map((d, i) => (
              <fieldset className="row-group" key={d.id || `new-dep-${i}`}>
                <legend>
                  Department {i + 1}
                  {d.name ? `: ${d.name}` : ''}
                </legend>
                <Field
                  id={`d${i}-name`}
                  name={`departments[${i}].name`}
                  label="Department name"
                  value={d.name}
                  onChange={setDept(i, 'name')}
                  error={err(`departments[${i}].name`)}
                />
                <FieldError id={`d${i}-positions`} error={err(`departments[${i}].positions`)} />
                {d.positions.map((p, j) => {
                  const at = `departments[${i}].positions[${j}]`;
                  return (
                    <fieldset className="row-group inner" key={p.id || `new-pos-${i}-${j}`}>
                      <legend>
                        Position {j + 1}
                        {p.title ? `: ${p.title}` : ''}
                      </legend>
                      <div className="fields">
                        <Field
                          id={`d${i}p${j}-title`}
                          name={`${at}.title`}
                          label="Title"
                          value={p.title}
                          onChange={setPos(i, j, 'title')}
                          error={err(`${at}.title`)}
                        />
                        <Field
                          id={`d${i}p${j}-quota`}
                          name={`${at}.quota`}
                          label="Quota (members)"
                          type="number"
                          min="1"
                          max="50"
                          step="1"
                          inputMode="numeric"
                          value={p.quota}
                          onChange={setPos(i, j, 'quota')}
                          error={err(`${at}.quota`)}
                        />
                        <Field
                          id={`d${i}p${j}-description`}
                          name={`${at}.description`}
                          label="Description"
                          as="textarea"
                          rows={3}
                          className="wide"
                          value={p.description}
                          onChange={setPos(i, j, 'description')}
                          error={err(`${at}.description`)}
                        />
                        <Field
                          id={`d${i}p${j}-requirements`}
                          name={`${at}.requirements`}
                          label="Requirements"
                          as="textarea"
                          rows={3}
                          className="wide"
                          value={p.requirements}
                          onChange={setPos(i, j, 'requirements')}
                          error={err(`${at}.requirements`)}
                        />
                      </div>
                      <div className="actions">
                        <button
                          type="button"
                          className="danger"
                          onClick={() =>
                            update((v) => {
                              v.departments[i].positions.splice(j, 1);
                              return v;
                            })
                          }
                        >
                          Remove position {j + 1}
                        </button>
                      </div>
                    </fieldset>
                  );
                })}
                <div className="actions">
                  <button
                    type="button"
                    onClick={() =>
                      update((v) => {
                        v.departments[i].positions.push(emptyPosition());
                        return v;
                      })
                    }
                  >
                    Add a position
                  </button>
                  <button
                    type="button"
                    className="danger"
                    onClick={() =>
                      update((v) => {
                        v.departments.splice(i, 1);
                        return v;
                      })
                    }
                  >
                    Remove department {i + 1}
                  </button>
                </div>
              </fieldset>
            ))}
            <div className="actions">
              <button
                type="button"
                onClick={() =>
                  update((v) => {
                    v.departments.push(emptyDepartment());
                    return v;
                  })
                }
              >
                Add a department
              </button>
            </div>
          </section>

          <div className="actions sticky-actions">
            <button type="button" onClick={() => send('draft')} disabled={busy}>
              Save as Draft
            </button>
            <button type="button" aria-expanded={preview} onClick={() => setPreview((p) => !p)}>
              {preview ? 'Hide preview' : 'Preview Campaign'}
            </button>
            <button type="submit" className="primary" disabled={busy}>
              {busy ? 'Sending…' : 'Publish Campaign'}
            </button>
          </div>
        </fieldset>
      </form>

      {preview ? (
        <section id="campaign-preview" className="preview" aria-labelledby="preview-title">
          <h2 id="preview-title">Preview: what students will see</h2>
          <CampaignView campaign={{ ...toBody(values), phase: meta.phase }} level={3} />
        </section>
      ) : null}

      <p>
        <Link className="button-link secondary" to="/executive/applications">
          Go to Applications
        </Link>
      </p>
    </>
  );
}
