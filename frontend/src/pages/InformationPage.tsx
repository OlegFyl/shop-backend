import "./InformationPage.css"
import { Link } from "react-router-dom"

export default function InformationPage() {
    return (
        <section className="information-page">
            <div className="information-heading">
                <h1>Інформація</h1>
                <p>
                    Тут ви знайдете інформацію про NAYA.WEDD,
                    оформлення замовлень, доставку та захист персональних даних.
                </p>
            </div>

            <div className="information-placeholder">
                <h2>Політика конфіденційності</h2>
                <p>
                    Дізнайтеся, які дані сайт отримує під час реєстрації,
                    оформлення замовлення та користування обліковим записом.
                </p>
                <Link className="information-policy-link" to="/information/privacy-policy">
                    Переглянути політику
                </Link>
            </div>
        </section>
    )
}
