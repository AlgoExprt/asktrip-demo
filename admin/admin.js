const state = { apiBase: '', token: '', agency: null }
const profileFields = [
  ['agencyName', 'Partner Name'],
  ['gstin', 'GSTIN'],
  ['email', 'Email address'],
  ['legalName', 'Agency Legal Name'],
  ['tradeName', 'Trade/Brand Name'],
  ['pan', 'PAN Number'],
  ['businessType', 'Business Type'],
  ['established', 'Year of Establishment'],
  ['website', 'Company website'],
  ['contactPerson', 'Primary contact person'],
  ['designation', 'Designation'],
  ['mobile', 'Mobile Number'],
  ['alternate', 'Alternate Mobile number'],
  ['registeredAddress', 'Registered address'],
  ['city', 'City'],
  ['state', 'State'],
  ['pin', 'Pincode'],
]

const byId = id => document.getElementById(id)
const message = text => { byId('workspace-message').textContent = text }

async function api(path, options = {}) {
  const response = await fetch(`${state.apiBase}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(state.token ? { Authorization: `Bearer ${state.token}` } : {}),
      ...options.headers,
    },
  })
  const result = await response.json()
  if (!response.ok) throw new Error(result.message || 'Request failed.')
  return result
}

byId('login-form').addEventListener('submit', async event => {
  event.preventDefault()
  byId('login-error').textContent = ''
  state.apiBase = byId('api-base').value.trim().replace(/\/+$/, '')
  try {
    const result = await api('/api/admin/login', {
      method: 'POST',
      body: JSON.stringify({ token: byId('admin-token').value }),
    })
    state.token = result.token
    byId('login-panel').hidden = true
    byId('workspace').hidden = false
    byId('logout').hidden = false
    await Promise.all([loadQuotes(), loadBookings()])
    message('Connected to Google Sheets.')
  } catch (error) {
    byId('login-error').textContent = error.message
  }
})

byId('logout').addEventListener('click', () => {
  state.token = ''
  state.agency = null
  byId('workspace').hidden = true
  byId('login-panel').hidden = false
  byId('logout').hidden = true
  byId('admin-token').value = ''
  byId('agency-form').hidden = true
  message('')
})

document.querySelectorAll('.tab').forEach(button => button.addEventListener('click', () => {
  document.querySelectorAll('.tab').forEach(tab => tab.classList.toggle('active', tab === button))
  document.querySelectorAll('.admin-panel').forEach(panel => {
    panel.hidden = panel.id !== `${button.dataset.panel}-panel`
  })
  if (button.dataset.panel === 'quotations') loadQuotes().catch(error => message(error.message))
  if (button.dataset.panel === 'bookings') loadBookings().catch(error => message(error.message))
}))

byId('search-form').addEventListener('submit', async event => {
  event.preventDefault()
  message('')
  try {
    const term = encodeURIComponent(byId('agency-search').value.trim())
    const agencies = await api(`/api/admin/agencies?q=${term}`)
    renderAgencies(agencies)
  } catch (error) { message(error.message) }
})

function renderAgencies(agencies) {
  const container = byId('agency-results')
  container.replaceChildren()
  byId('agency-form').hidden = true
  if (!agencies.length) {
    container.append(Object.assign(document.createElement('p'), { className: 'empty', textContent: 'No matching agencies.' }))
    return
  }
  agencies.forEach(agency => {
    const button = document.createElement('button')
    button.type = 'button'
    button.className = 'agency-result'
    const name = document.createElement('span')
    const strong = document.createElement('strong')
    strong.textContent = agency.agencyName
    const details = document.createElement('small')
    details.textContent = `${agency.partnerId} · ${agency.email}`
    name.append(strong, details)
    const gstin = document.createElement('small')
    gstin.textContent = agency.gstin
    button.append(name, gstin)
    button.addEventListener('click', () => selectAgency(agency))
    container.append(button)
  })
}

function selectAgency(agency) {
  state.agency = agency
  byId('agency-heading').textContent = `${agency.agencyName} · Partner ID ${agency.partnerId}`
  const fields = byId('agency-fields')
  fields.replaceChildren()
  profileFields.forEach(([key, label]) => {
    const wrapper = document.createElement('label')
    wrapper.textContent = label
    const input = document.createElement('input')
    input.name = key
    input.value = key === 'agencyName' || key === 'gstin' || key === 'email'
      ? agency[key] || ''
      : agency.profile?.[key] || ''
    input.type = key === 'email' ? 'email' : 'text'
    input.required = ['agencyName', 'gstin', 'email'].includes(key)
    wrapper.append(input)
    fields.append(wrapper)
  })
  byId('agency-form').hidden = false
}

byId('agency-form').addEventListener('submit', async event => {
  event.preventDefault()
  if (!state.agency) return
  const values = Object.fromEntries(new FormData(event.currentTarget).entries())
  try {
    const updated = await api(`/api/admin/agencies/${encodeURIComponent(state.agency.partnerId)}`, {
      method: 'PUT',
      body: JSON.stringify(values),
    })
    selectAgency(updated)
    message(`Saved profile for Partner ID ${updated.partnerId}.`)
    const term = encodeURIComponent(byId('agency-search').value.trim())
    renderAgencies(await api(`/api/admin/agencies?q=${term}`))
    selectAgency(updated)
  } catch (error) { message(error.message) }
})

async function loadQuotes() {
  const quotes = await api('/api/admin/quotations')
  const container = byId('quote-results')
  container.replaceChildren()
  if (!quotes.length) return showEmpty(container, 'No quotations.')
  quotes.forEach(quote => {
    const row = document.createElement('article')
    row.className = 'quote-row'
    const content = document.createElement('div')
    content.className = 'quote-content'
    const heading = document.createElement('div')
    heading.className = 'quote-heading'
    const hotel = document.createElement('span')
    const hotelName = document.createElement('strong')
    hotelName.textContent = quote.hotelName
    const quoteId = document.createElement('small')
    quoteId.textContent = `${quote.quoteId} · Partner ${quote.partnerId}`
    hotel.append(hotelName, quoteId)
    const status = document.createElement('b')
    status.textContent = quote.status
    heading.append(hotel, status)
    const details = document.createElement('small')
    details.textContent = `${quote.destination} · ${quote.guestName} · ${quote.checkIn} to ${quote.checkOut}`
    const fields = document.createElement('div')
    fields.className = 'quote-fields'
    const price = document.createElement('label')
    price.textContent = 'Quoted price'
    const priceInput = document.createElement('input')
    priceInput.type = 'number'
    priceInput.min = '0'
    priceInput.step = '0.01'
    priceInput.value = quote.quotedPrice ?? ''
    price.append(priceInput)
    const statusLabel = document.createElement('label')
    statusLabel.textContent = 'Quotation status'
    const statusSelect = document.createElement('select')
    ;['New', 'Quoted', 'Under Negotiation', 'Accepted', 'Rejected'].forEach(value => {
      const option = document.createElement('option')
      option.value = value
      option.textContent = value
      statusSelect.append(option)
    })
    statusSelect.value = quote.status
    statusLabel.append(statusSelect)
    const save = document.createElement('button')
    save.type = 'button'
    save.className = 'button primary'
    save.textContent = 'Save quotation'
    save.addEventListener('click', async () => {
      try {
        await api(`/api/admin/quotations/${encodeURIComponent(quote.quoteId)}`, {
          method: 'PATCH',
          body: JSON.stringify({ status: statusSelect.value, quotedPrice: priceInput.value }),
        })
        message(`Updated ${quote.quoteId}.`)
        await loadQuotes()
        if (statusSelect.value === 'Accepted') await loadBookings()
      } catch (error) { message(error.message) }
    })
    fields.append(price, statusLabel, save)
    content.append(heading, details, fields)
    row.append(content)
    container.append(row)
  })
}

async function loadBookings() {
  const bookings = await api('/api/admin/bookings')
  const container = byId('booking-results')
  container.replaceChildren()
  if (!bookings.length) return showEmpty(container, 'No bookings.')
  bookings.forEach(booking => {
    const row = document.createElement('article')
    row.className = 'booking-row'
    const details = document.createElement('span')
    details.className = 'booking-heading'
    const name = document.createElement('strong')
    name.textContent = booking.hotelName
    const metadata = document.createElement('small')
    metadata.textContent = `${booking.quoteId} · Partner ${booking.partnerId} · ${booking.destination} · ${booking.checkIn} to ${booking.checkOut}`
    details.append(name, metadata)
    row.append(details)
    const status = document.createElement('strong')
    status.textContent = booking.bookingStatus
    row.append(status)
    if (booking.bookingStatus === 'Pending') {
      const confirm = document.createElement('button')
      confirm.className = 'button primary'
      confirm.textContent = 'Confirm'
      confirm.addEventListener('click', async () => {
        try {
          await api(`/api/admin/bookings/${encodeURIComponent(booking.quoteId)}`, {
            method: 'PATCH',
            body: JSON.stringify({ status: 'Confirmed' }),
          })
          message(`Confirmed booking ${booking.quoteId}.`)
          await loadBookings()
        } catch (error) { message(error.message) }
      })
      row.append(confirm)
    }
    container.append(row)
  })
}

function showEmpty(container, text) {
  const empty = document.createElement('p')
  empty.className = 'empty'
  empty.textContent = text
  container.append(empty)
}

byId('refresh-quotes').addEventListener('click', () => loadQuotes().catch(error => message(error.message)))
byId('refresh-bookings').addEventListener('click', () => loadBookings().catch(error => message(error.message)))
