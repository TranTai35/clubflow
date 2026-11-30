import { Link, useLocation } from 'react-router-dom';
import { homeFor, useAuth } from '../auth.jsx';
import { useTitle } from '../lib/hooks.js';

export default function NotFound() {
  useTitle('Không tìm thấy trang');
  const { user } = useAuth();
  const { pathname } = useLocation();
  return (
    <section className="page narrow">
      <h1>Không tìm thấy trang</h1>
      <p className="lead">
        Không có trang nào ở địa chỉ <code>{pathname}</code>.
      </p>
      <p>
        <Link className="button-link" to={user ? homeFor(user.role) : '/'}>
          {user ? 'Về trang chính của bạn' : 'Xem chiến dịch tuyển thành viên'}
        </Link>
      </p>
    </section>
  );
}
