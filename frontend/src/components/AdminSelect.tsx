
import { useEffect, useRef, useState } from "react"

export interface AdminSelectOption {
    value: string
    label: string
    disabled?: boolean
}

interface AdminSelectProps {
    id?: string
    value: string
    options: AdminSelectOption[]
    onChange: (value: string) => void
    placeholder?: string
    disabled?: boolean
}

export default function AdminSelect({
    id,
    value,
    options,
    onChange,
    placeholder = "Оберіть значення",
    disabled = false,
}: AdminSelectProps) {
    const [isOpen, setIsOpen] = useState(false)
    const selectRef = useRef<HTMLDivElement>(null)

    const selectedOption = options.find(
        option => option.value === value
    )

    // Закрытие при клике за пределами списка
    useEffect(() => {
        function handleClickOutside(event: MouseEvent) {
            if (
                selectRef.current &&
                !selectRef.current.contains(event.target as Node)
            ) {
                setIsOpen(false)
            }
        }

        function handleEscape(event: KeyboardEvent) {
            if (event.key === "Escape") {
                setIsOpen(false)
            }
        }

        document.addEventListener("mousedown", handleClickOutside)
        document.addEventListener("keydown", handleEscape)

        return () => {
            document.removeEventListener("mousedown", handleClickOutside)
            document.removeEventListener("keydown", handleEscape)
        }
    }, [])

    function handleSelect(option: AdminSelectOption) {
        if (option.disabled) return

        onChange(option.value)
        setIsOpen(false)
    }

    return (
        <div
            className={`admin-select ${isOpen ? "is-open" : ""}`}
            ref={selectRef}
        >
            <button
                id={id}
                type="button"
                className="admin-select-trigger"
                onClick={() => setIsOpen(prev => !prev)}
                disabled={disabled}
                aria-haspopup="listbox"
                aria-expanded={isOpen}
            >
                <span>
                    {selectedOption?.label ?? placeholder}
                </span>

                <span className="admin-select-arrow" aria-hidden="true" />
            </button>

            <div
                className="admin-select-dropdown"
                role="listbox"
                aria-hidden={!isOpen}
            >
                {options.map(option => (
                    <button
                        key={option.value}
                        type="button"
                        role="option"
                        aria-selected={option.value === value}
                        className={`admin-select-option ${option.value === value ? "is-selected" : ""
                            } ${option.disabled ? "is-disabled" : ""}`}
                        disabled={option.disabled}
                        onClick={() => handleSelect(option)}
                        tabIndex={isOpen ? 0 : -1}
                    >
                        <span>{option.label}</span>

                        {option.value === value && (
                            <span className="admin-select-check">
                                ✓
                            </span>
                        )}
                    </button>
                ))}
            </div>
        </div>
    )
}
