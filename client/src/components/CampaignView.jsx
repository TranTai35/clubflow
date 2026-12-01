import { Link } from 'react-router-dom';
import { formatDate, PHASE_LABEL, plural } from '../lib/format.js';

const H = ({ level, children, ...rest }) => {
  const Tag = `h${Math.min(level, 6)}`;
  return <Tag {...rest}>{children}</Tag>;
};

/**
 * The campaign as students see it. Used by the public page (C1) and by
 * Preview Campaign (C3), which passes the form's values.
 * level: the heading level of the campaign name.
 */
export default function CampaignView({ campaign, level = 2, showApply = false }) {
  const departments = campaign.departments || [];
  const positionCount = departments.reduce((n, d) => n + (d.positions || []).length, 0);
  return (
    <div className="campaign-view">
      <section className="panel" aria-labelledby="campaign-name">
        <p className="eyebrow">{campaign.hostClub || 'Host club not set'}</p>
        <H level={level} id="campaign-name" className="campaign-title">
          {campaign.name || 'Untitled campaign'}
        </H>
        {campaign.phase ? (
          <p className={`phase phase-${campaign.phase}`}>{PHASE_LABEL[campaign.phase]}</p>
        ) : null}
        <p className="description">{campaign.description || 'No description yet.'}</p>
        <dl className="facts">
          <div>
            <dt>Applications open</dt>
            <dd>{formatDate(campaign.opensOn)}</dd>
          </div>
          <div>
            <dt>Applications close</dt>
            <dd>{formatDate(campaign.closesOn)}</dd>
          </div>
          <div>
            <dt>Interview day</dt>
            <dd>{formatDate(campaign.interviewDate)}</dd>
          </div>
          <div>
            <dt>Open positions</dt>
            <dd>{plural(positionCount, 'position')}</dd>
          </div>
        </dl>
        <H level={level + 1}>How to apply</H>
        <p className="instructions">{campaign.instructions || 'No instructions yet.'}</p>
      </section>

      <section className="panel" aria-labelledby="positions-title">
        <H level={level} id="positions-title">
          Departments and positions
        </H>
        {departments.length === 0 ? (
          <p className="state state-empty">This campaign has no departments or positions yet.</p>
        ) : (
          departments.map((d, i) => (
            <div className="department" key={d.id || `dep-${i}`}>
              <H level={level + 1}>{d.name || `Department ${i + 1}`}</H>
              {(d.positions || []).length === 0 ? (
                <p className="state state-empty">No positions in this department.</p>
              ) : (
                <ul className="position-list">
                  {d.positions.map((p, j) => (
                    <li className="position-card" key={p.id || `pos-${i}-${j}`}>
                      <H level={level + 2}>{p.title || `Position ${j + 1}`}</H>
                      <p className="quota">
                        Quota: {p.quota ? plural(Number(p.quota), 'member') : 'not set'}
                      </p>
                      <p>{p.description || 'No description yet.'}</p>
                      <p>
                        <strong>Requirements:</strong> {p.requirements || 'not set'}
                      </p>
                      {showApply && p.id ? (
                        <p>
                          <Link className="button-link" to={`/apply/${encodeURIComponent(p.id)}`}>
                            Apply for {p.title}
                          </Link>
                        </p>
                      ) : null}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          ))
        )}
      </section>
    </div>
  );
}
