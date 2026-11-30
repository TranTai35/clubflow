import { Link } from 'react-router-dom';
import { useResource, useTitle } from '../../lib/hooks.js';
import { formatDate, formatMoment, PHASE_LABEL } from '../../lib/format.js';
import { Loadable } from '../../components/State.jsx';

// The Executive's home: where the campaign stands, and the steps in order.
export default function ExecHome() {
  useTitle('Tổng quan tuyển thành viên');
  const res = useResource('/api/campaign/draft');

  return (
    <div className="page">
      <header className="page-head">
        <p className="eyebrow">Ban điều hành</p>
        <h1>Tổng quan tuyển thành viên</h1>
        <p className="lead">Chạy chiến dịch theo từng bước: công bố chiến dịch, chuẩn bị phỏng vấn, duyệt hồ sơ, chốt lịch, công bố kết quả.</p>
      </header>
      <Loadable res={res} what="chiến dịch">
        {({ campaign: c }) => (
          <section className="panel" aria-labelledby="overview-campaign">
            <h2 id="overview-campaign">{c.name || 'Chiến dịch chưa đặt tên'}</h2>
            <p className={`phase phase-${c.phase}`}>{PHASE_LABEL[c.phase]}</p>
            <dl className="facts">
              <div>
                <dt>Mở nhận hồ sơ</dt>
                <dd>{formatDate(c.opensOn)}</dd>
              </div>
              <div>
                <dt>Hạn nộp hồ sơ</dt>
                <dd>{formatDate(c.closesOn)}</dd>
              </div>
              <div>
                <dt>Ngày phỏng vấn</dt>
                <dd>{formatDate(c.interviewDate)}</dd>
              </div>
              <div>
                <dt>Công bố gần nhất</dt>
                <dd>{formatMoment(c.publishedAt)}</dd>
              </div>
            </dl>
            {c.hasUnpublishedChanges ? <p className="notice">Bản nháp có thay đổi chưa được công bố.</p> : null}
          </section>
        )}
      </Loadable>
      <section className="panel" aria-labelledby="steps-title">
        <h2 id="steps-title">Các bước</h2>
        <ol className="step-links">
          <li>
            <Link to="/executive/campaign">Thiết lập chiến dịch</Link> — thông tin, ngày, ban và vị trí; lưu nháp, xem trước, công bố; đóng nhận hồ sơ.
          </li>
          <li>
            <Link to="/executive/setup">Thiết lập phỏng vấn</Link> — người phỏng vấn và vị trí phụ trách, giờ rảnh, phòng, thời lượng mỗi buổi.
          </li>
          <li>
            <Link to="/executive/applications">Duyệt hồ sơ</Link> — xem CV, cho đạt hoặc loại, ghi chú nội bộ.
          </li>
          <li>
            <Link to="/executive/schedule">Xếp lịch phỏng vấn</Link> — tạo, điều chỉnh và chốt lịch.
          </li>
          <li>
            <Link to="/executive/results">Kết quả phỏng vấn</Link> — ghi nhận và công bố Đạt hoặc Không đạt.
          </li>
        </ol>
      </section>
    </div>
  );
}
