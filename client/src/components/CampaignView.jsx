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
        <p className="eyebrow">{campaign.hostClub || 'Chưa có câu lạc bộ tổ chức'}</p>
        <H level={level} id="campaign-name" className="campaign-title">
          {campaign.name || 'Chiến dịch chưa đặt tên'}
        </H>
        {campaign.phase ? <p className={`phase phase-${campaign.phase}`}>{PHASE_LABEL[campaign.phase]}</p> : null}
        <p className="description">{campaign.description || 'Chưa có mô tả.'}</p>
        <dl className="facts">
          <div>
            <dt>Mở nhận hồ sơ</dt>
            <dd>{formatDate(campaign.opensOn)}</dd>
          </div>
          <div>
            <dt>Hạn nộp hồ sơ</dt>
            <dd>{formatDate(campaign.closesOn)}</dd>
          </div>
          <div>
            <dt>Ngày phỏng vấn</dt>
            <dd>{formatDate(campaign.interviewDate)}</dd>
          </div>
          <div>
            <dt>Số vị trí tuyển</dt>
            <dd>{plural(positionCount, 'vị trí')}</dd>
          </div>
        </dl>
        <H level={level + 1}>Cách ứng tuyển</H>
        <p className="instructions">{campaign.instructions || 'Chưa có hướng dẫn.'}</p>
      </section>

      <section className="panel" aria-labelledby="positions-title">
        <H level={level} id="positions-title">
          Các ban và vị trí
        </H>
        {departments.length === 0 ? (
          <p className="state state-empty">Chiến dịch chưa có ban hoặc vị trí nào.</p>
        ) : (
          departments.map((d, i) => (
            <div className="department" key={d.id || `dep-${i}`}>
              <H level={level + 1}>{d.name || `Ban ${i + 1}`}</H>
              {(d.positions || []).length === 0 ? (
                <p className="state state-empty">Ban này chưa có vị trí nào.</p>
              ) : (
                <ul className="position-list">
                  {d.positions.map((p, j) => (
                    <li className="position-card" key={p.id || `pos-${i}-${j}`}>
                      <H level={level + 2}>{p.title || `Vị trí ${j + 1}`}</H>
                      <p className="quota">
                        Chỉ tiêu: {p.quota ? plural(Number(p.quota), 'thành viên') : 'chưa đặt'}
                      </p>
                      <p>{p.description || 'No description yet.'}</p>
                      <p>
                        <strong>Yêu cầu:</strong> {p.requirements || 'chưa đặt'}
                      </p>
                      {showApply && p.id ? (
                        <p>
                          <Link className="button-link" to={`/apply/${encodeURIComponent(p.id)}`}>
                            Ứng tuyển {p.title}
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
