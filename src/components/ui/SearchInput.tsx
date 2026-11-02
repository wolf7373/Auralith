import type { ChangeEvent } from 'react'
import Input from 'antd/es/input'
import { Search } from './Icons'

export interface SearchInputProps {
  value: string
  placeholder?: string
  onChange: (val: string) => void
  onPressEnter?: () => void
  allowClear?: boolean
}

export function SearchInput({
  value,
  placeholder = 'Search tracks, artists, albums...',
  onChange,
  onPressEnter,
  allowClear = true,
}: SearchInputProps) {
  return (
    <Input
      prefix={<Search className="w-4 h-4 text-neutral-400 mr-1" />}
      value={value}
      placeholder={placeholder}
      allowClear={allowClear}
      onChange={(e: ChangeEvent<HTMLInputElement>) => onChange(e.target.value)}
      onPressEnter={onPressEnter}
      className="bg-neutral-900 border-neutral-700 text-neutral-100 placeholder:text-neutral-500 rounded-lg py-2"
    />
  )
}

