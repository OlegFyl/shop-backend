
interface AdminSectionPageProps {
    title: string
    description: string
}

export default function AdminSectionPage({
    title,
    description,
}: AdminSectionPageProps) {
    return (
        <section className="admin-section-page">
            <div className="admin-page-heading">
                <h1>{title}</h1>
                <p>{description}</p>
            </div>

            <div className="admin-placeholder">
                <h2>{title}</h2>
                <p>Раздел находится в разработке.</p>
            </div>
        </section>
    )
}
