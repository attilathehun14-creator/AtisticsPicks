import * as React from "react"
import { Check, ChevronDown } from "lucide-react"

import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command"

const SelectContext = React.createContext(null)

function useSelectContext(name) {
  const context = React.useContext(SelectContext)
  if (!context) {
    throw new Error(`${name} must be used within Select`)
  }
  return context
}

function Select({
  value,
  defaultValue,
  onValueChange,
  open: openProp,
  onOpenChange,
  children,
}) {
  const [internalValue, setInternalValue] = React.useState(defaultValue ?? "")
  const [internalOpen, setInternalOpen] = React.useState(false)
  const [selectedLabel, setSelectedLabel] = React.useState("")

  const isControlled = value !== undefined
  const currentValue = isControlled ? value : internalValue
  const open = openProp !== undefined ? openProp : internalOpen

  const setValue = React.useCallback((nextValue, nextLabel = "") => {
    if (!isControlled) {
      setInternalValue(nextValue)
    }
    if (nextLabel) {
      setSelectedLabel(nextLabel)
    }
    onValueChange?.(nextValue)
  }, [isControlled, onValueChange])

  const setOpen = React.useCallback((nextOpen) => {
    if (openProp === undefined) {
      setInternalOpen(nextOpen)
    }
    onOpenChange?.(nextOpen)
  }, [onOpenChange, openProp])

  const contextValue = React.useMemo(() => ({
    value: currentValue,
    setValue,
    open,
    setOpen,
    selectedLabel,
    setSelectedLabel,
  }), [currentValue, open, selectedLabel, setOpen, setValue])

  return (
    <SelectContext.Provider value={contextValue}>
      <Popover open={open} onOpenChange={setOpen}>
        {children}
      </Popover>
    </SelectContext.Provider>
  )
}

const SelectTrigger = React.forwardRef(({ className, children, ...props }, ref) => (
  <PopoverTrigger asChild>
    <Button
      ref={ref}
      variant="outline"
      role="combobox"
      className={cn("w-full justify-between", className)}
      {...props}
    >
      {children}
      <ChevronDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
    </Button>
  </PopoverTrigger>
))
SelectTrigger.displayName = "SelectTrigger"

function SelectValue({ placeholder }) {
  const { value, selectedLabel } = useSelectContext("SelectValue")

  if (!value) {
    return <span className="text-muted-foreground">{placeholder}</span>
  }

  return <span>{selectedLabel || value}</span>
}

const SelectContent = React.forwardRef(({ className, children, ...props }, ref) => (
  <PopoverContent className={cn("p-0", className)} {...props} ref={ref}>
    <Command>
      <CommandList>{children}</CommandList>
    </Command>
  </PopoverContent>
))
SelectContent.displayName = "SelectContent"

const SelectItem = React.forwardRef(({ className, children, value, ...props }, ref) => {
  const { value: selectedValue, setValue, setOpen } = useSelectContext("SelectItem")
  const label = React.Children.toArray(children)
    .filter((c) => typeof c === "string" || typeof c === "number")
    .join("")
    .trim()
  const isSelected = selectedValue === value

  return (
    <CommandItem
      ref={ref}
      className={className}
      onSelect={() => {
        setValue(value, label)
        setOpen(false)
      }}
      {...props}
    >
      {children}
      <Check className={cn("ml-auto h-4 w-4", isSelected ? "opacity-100" : "opacity-0")} />
    </CommandItem>
  )
})
SelectItem.displayName = "SelectItem"

const SelectGroup = CommandGroup
const SelectLabel = ({ children }) => <div className="px-2 py-1.5 text-sm font-semibold">{children}</div>

export {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
  SelectGroup,
  SelectLabel,
  Command,
  CommandEmpty,
  CommandInput,
  CommandItem,
  CommandList,
}
