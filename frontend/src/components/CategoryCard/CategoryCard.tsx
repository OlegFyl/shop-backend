
import "./CategoryCard.css"
import { API_URL } from "../../services/api"

interface CategoryCardProps {
    name: string
    image: string | null
    onClick: () => void
    isActive?: boolean
}

const CategoryCard = ({ name, image, onClick, isActive = false }: CategoryCardProps) => {
    const imageUrl = image
        ? image.startsWith("/images/")
            ? image
            : `${API_URL}/${image.replace(/^\/+/, "")}`
        : "/images/category-placeholder.png"

    return (
        <div
            className={`category-card ${isActive ? "active" : ""}`}
            onClick={onClick}
        >
            <img src={imageUrl} alt={name} />
            <h3 className={name === "Зі знижкою" ? "discount-title" : ""}>
                {name}
            </h3>
        </div>
    )
}

export default CategoryCard
