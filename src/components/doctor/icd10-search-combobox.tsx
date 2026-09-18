import React, { useState, useRef, useEffect } from 'react'
import { Search, Stethoscope, Check, BookOpen } from 'lucide-react'
import { searchIcd10, type Icd10Item } from '@/config/icd10-dataset'
import { Badge } from '@/components/ui/badge'

interface Icd10SearchComboboxProps {
  value: string
  codeValue: string
  onChange: (diagnosisName: string, icdCode: string) => void
  disabled?: boolean
}

export function Icd10SearchCombobox({
  value,
  codeValue,
  onChange,
  disabled = false,
}: Icd10SearchComboboxProps) {
  const [searchTerm, setSearchTerm] = useState(value)
  const [isOpen, setIsOpen] = useState(false)
  const [results, setResults] = useState<Icd10Item[]>([])
  const wrapperRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    setSearchTerm(value)
  }, [value])

  useEffect(() => {
    if (isOpen) {
      const items = searchIcd10(searchTerm, 10)
      setResults(items)
    }
  }, [searchTerm, isOpen])

  // Close dropdown on click outside
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (wrapperRef.current && !wrapperRef.current.contains(event.target as Node)) {
        setIsOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => {
      document.removeEventListener('mousedown', handleClickOutside)
    }
  }, [])

  const handleSelect = (item: Icd10Item) => {
    setSearchTerm(item.nameId)
    onChange(item.nameId, item.code)
    setIsOpen(false)
  }

  const handleCustomInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value
    setSearchTerm(val)
    onChange(val, codeValue)
    setIsOpen(true)
  }

  return (
    <div ref={wrapperRef} className="relative w-full space-y-1.5">
      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
        <input
          type="text"
          disabled={disabled}
          placeholder="Ketik nama penyakit (misal: maag, tipes, tensi tinggi, ispa, diare)..."
          value={searchTerm}
          onChange={handleCustomInput}
          onFocus={() => setIsOpen(true)}
          className="w-full pl-9 pr-24 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 transition-all text-slate-800 placeholder:text-slate-400 font-medium"
        />
        {codeValue && (
          <div className="absolute right-2.5 top-1/2 -translate-y-1/2">
            <Badge className="bg-emerald-100 text-emerald-800 hover:bg-emerald-100 border border-emerald-300 font-mono text-xs px-2 py-0.5 font-bold">
              ICD: {codeValue}
            </Badge>
          </div>
        )}
      </div>

      {isOpen && results.length > 0 && (
        <div className="absolute z-50 w-full mt-1 bg-white rounded-lg shadow-xl border border-slate-200 max-h-72 overflow-y-auto divide-y divide-slate-100 animate-in fade-in slide-in-from-top-1 duration-150">
          <div className="px-3 py-1.5 bg-slate-50 flex items-center justify-between text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
            <span className="flex items-center gap-1.5">
              <BookOpen className="w-3.5 h-3.5 text-emerald-600" />
              Saran Diagnosis Master ICD-10 (Offline)
            </span>
            <span>{results.length} ditemukan</span>
          </div>

          {results.map((item) => {
            const isSelected = codeValue === item.code
            return (
              <button
                key={item.code}
                type="button"
                onClick={() => handleSelect(item)}
                className={`w-full text-left px-3.5 py-2.5 hover:bg-emerald-50/70 transition-colors flex items-start justify-between gap-3 ${
                  isSelected ? 'bg-emerald-50/90' : ''
                }`}
              >
                <div className="space-y-0.5 flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-semibold text-slate-800 truncate">
                      {item.nameId}
                    </span>
                    <Badge variant="outline" className="text-[11px] px-1.5 py-0 font-mono font-bold bg-white text-emerald-700 border-emerald-300">
                      {item.code}
                    </Badge>
                  </div>
                  <div className="text-xs text-slate-500 truncate italic">
                    {item.name}
                  </div>
                  {item.synonyms.length > 0 && (
                    <div className="text-[11px] text-slate-400 truncate">
                      Kata kunci: {item.synonyms.slice(0, 4).join(', ')}
                    </div>
                  )}
                </div>

                {isSelected && (
                  <Check className="w-4 h-4 text-emerald-600 mt-1 flex-shrink-0" />
                )}
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}
