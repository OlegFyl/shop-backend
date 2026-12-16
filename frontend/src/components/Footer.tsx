import "./Footer.css"
import { Link } from "react-router-dom"

export default function Footer() {
    return (
        <footer className="footer">
            <div className="footer-content">

                <div className="footer-contacts">
                    <h3>Контакти</h3>

                    <div className="footer-contact-links">
                        <a href="tel:+380977134798" className="footer-phone-link">
                            Телефон: +380977134798
                        </a>

                        <a
                            href="https://www.instagram.com/naya.wedd/"
                            target="_blank"
                            rel="noopener noreferrer"
                            className="footer-instagram-link"
                            aria-label="Instagram Naya.wedd"
                        >
                            <svg
                                width="18"
                                height="18"
                                viewBox="0 0 24 24"
                                fill="none"
                                stroke="currentColor"
                                strokeWidth="1.7"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                            >
                                <rect x="3" y="3" width="18" height="18" rx="5" />
                                <circle cx="12" cy="12" r="4" />
                                <circle cx="17.5" cy="6.5" r="0.8" fill="currentColor" />
                            </svg>
                            <span>Instagram</span>
                        </a>

                        <a
                            href="https://www.tiktok.com/@naya.wedd"
                            target="_blank"
                            rel="noopener noreferrer"
                            className="footer-tiktok-link"
                            aria-label="TikTok Naya.wedd"
                        >
                            <svg
                                width="18"
                                height="18"
                                viewBox="0 0 24 24"
                                fill="currentColor"
                            >
                                <path d="M19.6 7.2a5.8 5.8 0 0 1-4.1-1.7v8.2a6.1 6.1 0 1 1-6.1-6.1c.4 0 .8 0 1.2.1v3.4a2.7 2.7 0 1 0 1.5 2.4V2h3.4c.2 2.2 1.9 3.9 4.1 4.1v1.1Z" />
                            </svg>
                            <span>TikTok</span>
                        </a>
                    </div>
                </div>

                <div className="footer-info">
                    <h3>Покупцям</h3>
                    <Link to="/information">
                        Про нас, доставка та оплата
                    </Link>
                    <Link to="/information/privacy-policy">
                        Політика конфіденційності
                    </Link>
                </div>

            </div>

            <div className="footer-bottom">
                <p>
                    © {new Date().getFullYear()} Naya.wedd.
                    Усі права захищені.
                </p>
            </div>
        </footer>
    )
}
