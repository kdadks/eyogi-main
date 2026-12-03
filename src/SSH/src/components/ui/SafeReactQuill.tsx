import React, { useCallback } from 'react'
import ReactQuill, { ReactQuillProps } from 'react-quill'
import 'react-quill/dist/quill.snow.css'

/**
 * SafeReactQuill - A wrapper around ReactQuill that adds error handling
 * to prevent uncaught errors in onChange handlers
 */
interface SafeReactQuillProps extends Omit<ReactQuillProps, 'onChange'> {
  onChange?: (value: string) => void
}

export const SafeReactQuill: React.FC<SafeReactQuillProps> = ({
  onChange,
  value,
  theme = 'snow',
  ...props
}) => {
  const quillRef = React.useRef<ReactQuill>(null)

  // Ensure value is always a string and handle potential undefined/null
  const safeValue = React.useMemo(() => {
    try {
      if (value === null || value === undefined) return ''
      if (typeof value !== 'string') {
        console.warn('ReactQuill value is not a string:', typeof value, value)
        return String(value)
      }
      return value
    } catch (error) {
      console.error('Error processing ReactQuill value:', error)
      return ''
    }
  }, [value])

  // Store the last value to prevent onChange loops
  const lastValueRef = React.useRef<string>(safeValue)
  const isUserEditingRef = React.useRef<boolean>(false)

  const handleChange = useCallback(
    (content: string, _delta?: unknown, source?: string) => {
      try {
        // Ignore programmatic/mount updates from Quill so initial value doesn't clobber parent state
        if (source && source !== 'user') {
          return
        }

        // Ensure content is always a string
        const safeContent = content ?? ''

        // Prevent onChange loop by checking if value actually changed
        if (safeContent === lastValueRef.current) {
          return
        }

        isUserEditingRef.current = true
        lastValueRef.current = safeContent

        // Call onChange in a try-catch to prevent any errors from propagating
        if (onChange) {
          try {
            onChange(safeContent)
          } catch (onChangeError) {
            console.error('Error in onChange callback:', onChangeError)
          }
        }
      } catch (error) {
        console.error('Error in ReactQuill onChange handler:', error)
        // Attempt to recover by calling onChange with empty string
        if (onChange) {
          try {
            onChange('')
          } catch (recoveryError) {
            console.error('Failed to recover from ReactQuill error:', recoveryError)
          }
        }
      }
    },
    [onChange],
  )

  // Sync external value into Quill using Quill 2.x clipboard.convert({ html })
  // (react-quill v2 calls clipboard.convert(string), which returns an empty Delta in Quill 2.0.2)
  React.useEffect(() => {
    lastValueRef.current = safeValue

    if (isUserEditingRef.current) {
      isUserEditingRef.current = false
      return
    }

    try {
      const editor = quillRef.current?.getEditor()
      if (!editor) return

      const currentHtml = editor.root?.innerHTML ?? ''
      if (currentHtml === safeValue) return
      if (!safeValue && (currentHtml === '<p><br></p>' || currentHtml === '')) return

      const convert = editor.clipboard?.convert as unknown as (
        input: string | { html?: string; text?: string },
      ) => Parameters<typeof editor.setContents>[0]
      if (typeof convert === 'function') {
        const delta = convert.call(editor.clipboard, { html: safeValue })
        editor.setContents(delta, 'silent')
      }
    } catch (error) {
      console.error('Error syncing ReactQuill contents:', error)
    }
  }, [safeValue])

  return (
    <ReactQuill
      ref={quillRef}
      {...props}
      defaultValue={safeValue}
      onChange={handleChange}
      theme={theme}
    />
  )
}

export default SafeReactQuill
