import { render, screen } from '@testing-library/react'
import { describe, it, expect } from 'vitest'
import App from './App'

describe('App Smoke Test', () => {
  it('renders application shell with navigation, main content, and dock regions', () => {
    render(<App />)

    expect(screen.getByText('Again-gain')).toBeInTheDocument()
    expect(screen.getByRole('main', { name: /main content/i })).toBeInTheDocument()
    expect(screen.getByRole('complementary', { name: /video and lyrics dock/i })).toBeInTheDocument()
    expect(screen.getByText('Player Controls Placeholder')).toBeInTheDocument()
  })
})

