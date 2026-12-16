import "./ProductSkeleton.css"

interface ProductSkeletonProps {
    variant?: "card" | "page"
}

export default function ProductSkeleton({
    variant = "card"
}: ProductSkeletonProps) {
    if (variant === "page") {
        return (
            <div className="product-skeleton-page">
                <div className="skeleton-main-image"></div>

                <div className="skeleton-page-info">
                    <div className="skeleton-title"></div>
                    <div className="skeleton-description"></div>
                    <div className="skeleton-description short"></div>
                    <div className="skeleton-price"></div>
                    <div className="skeleton-button"></div>
                </div>
            </div>
        )
    }

    return (
        <div className="product-skeleton">
            <div className="skeleton-image"></div>

            <div className="skeleton-info">
                <div className="skeleton-title"></div>

                <div className="skeleton-bottom">
                    <div className="skeleton-price"></div>
                    <div className="skeleton-button"></div>
                </div>
            </div>
        </div>
    )
}