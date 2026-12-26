import { Link } from 'react-router-dom';
import { Mail } from 'lucide-react';
import PromoLogo from './PromoLogo';

// ПІДВАЛ САЙТУ (FULL-WIDTH FOOTER)
// ==========================================
function Footer() {
  return (
    <footer className="site-footer">
      <div className="footer-inner">
        <div className="footer-brand">
          <Link to="/" className="footer-logo" aria-label="PromoHUB — на головну">
            <PromoLogo size={32} withText />
          </Link>
          <p>Платформа локальних знижок та акцій. Знаходьте вигідні пропозиції закладів свого міста.</p>
        </div>

        <div className="footer-col">
          <h4>Користувачам</h4>
          <Link to="/#offers">Усі акції</Link>
          <Link to="/#how-it-works">Як це працює</Link>
          <Link to="/favorites">Обране</Link>
        </div>

        <div className="footer-col">
          <h4>Бізнесу</h4>
          <Link to="/#for-business">Розміщення акцій</Link>
          <Link to="/register">Зареєструвати заклад</Link>
          <Link to="/merchant">Кабінет закладу</Link>
        </div>

        <div className="footer-col">
          <h4>Підтримка</h4>
          <a href="mailto:support@promohub.qpon">
            <Mail size={14} /> support@promohub.qpon
          </a>
          <Link to="/privacy">Політика конфіденційності</Link>
          <Link to="/terms">Умови користування</Link>
        </div>
      </div>

      <div className="footer-bottom">
        <span>© {new Date().getFullYear()} PromoHUB. Усі права захищено.</span>
        <span>Зроблено в Україні 🇺🇦</span>
      </div>
    </footer>
  );
}

export default Footer;