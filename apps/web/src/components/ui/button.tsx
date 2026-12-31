import { Button as ButtonPrimitive } from "@base-ui/react/button"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "@/lib/cn"

const buttonVariants = cva(
  "group/button text-control inline-flex shrink-0 items-center justify-center rounded-md border border-transparent bg-clip-padding whitespace-nowrap transition-colors outline-none select-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:pointer-events-none disabled:opacity-50 aria-invalid:border-destructive [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  {
    variants: {
      variant: {
        default:
          "bg-primary text-primary-foreground hover:bg-primary-hover active:bg-primary-pressed aria-expanded:bg-primary-pressed",
        outline:
          "border-input bg-muted text-foreground hover:bg-hover hover:text-caption active:bg-pressed aria-expanded:bg-pressed aria-pressed:bg-pressed",
        secondary:
          "bg-secondary text-secondary-foreground hover:bg-secondary-hover aria-expanded:bg-secondary-hover",
        ghost:
          "text-foreground hover:bg-hover hover:text-caption active:bg-pressed aria-expanded:bg-pressed aria-pressed:bg-pressed",
        destructive:
          "bg-destructive text-primary-foreground hover:bg-destructive/90",
        success:
          "bg-success text-primary-foreground hover:bg-success/90",
        link: "text-link underline-offset-4 hover:underline",
      },
      size: {
        "2xs": "h-5.5 gap-1 px-2 text-xs [&_svg:not([class*='size-'])]:size-3",
        xs: "h-6 gap-1 px-2 text-xs [&_svg:not([class*='size-'])]:size-3",
        sm: "h-7 gap-1.5 px-3",
        default: "h-8 gap-1.5 px-3",
        lg: "h-9 gap-1.5 px-3",
        xl: "h-10 gap-2 rounded-lg px-4",
        "2xl": "h-12 gap-2 rounded-lg px-4",
        "icon-2xs": "size-5.5 [&_svg:not([class*='size-'])]:size-3",
        "icon-xs": "size-6",
        "icon-sm": "size-7",
        icon: "size-8",
        "icon-lg": "size-9",
        "icon-xl": "size-10 rounded-lg",
        "icon-2xl": "size-12 rounded-lg",
      },
    },
    defaultVariants: {
      variant: "outline",
      size: "default",
    },
  }
)

function Button({
  className,
  variant = "outline",
  size = "default",
  ...props
}: ButtonPrimitive.Props & VariantProps<typeof buttonVariants>) {
  return (
    <ButtonPrimitive
      data-slot="button"
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  )
}

export { Button, buttonVariants }
