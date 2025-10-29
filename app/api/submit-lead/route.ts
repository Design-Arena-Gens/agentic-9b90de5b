import { NextResponse } from 'next/server'
import { google } from 'googleapis'

export async function POST(request: Request) {
  try {
    const body = await request.json()
    const { name, email, phone, company, message, timestamp } = body

    // Validate required fields
    if (!name || !email) {
      return NextResponse.json(
        { error: 'Name and email are required' },
        { status: 400 }
      )
    }

    // Check if Google Sheets credentials are configured
    const privateKey = process.env.GOOGLE_SHEETS_PRIVATE_KEY
    const clientEmail = process.env.GOOGLE_SHEETS_CLIENT_EMAIL
    const spreadsheetId = process.env.GOOGLE_SHEETS_SPREADSHEET_ID

    if (!privateKey || !clientEmail || !spreadsheetId) {
      console.warn('Google Sheets credentials not configured. Lead data:', body)
      return NextResponse.json(
        {
          error: 'Google Sheets not configured. Please set up environment variables.',
          note: 'Lead was not saved. Configure GOOGLE_SHEETS_PRIVATE_KEY, GOOGLE_SHEETS_CLIENT_EMAIL, and GOOGLE_SHEETS_SPREADSHEET_ID.'
        },
        { status: 500 }
      )
    }

    // Initialize Google Sheets API
    const auth = new google.auth.GoogleAuth({
      credentials: {
        client_email: clientEmail,
        private_key: privateKey.replace(/\\n/g, '\n'),
      },
      scopes: ['https://www.googleapis.com/auth/spreadsheets'],
    })

    const sheets = google.sheets({ version: 'v4', auth })

    // Prepare the row data
    const row = [
      new Date(timestamp).toLocaleString(),
      name,
      email,
      phone || '',
      company || '',
      message || ''
    ]

    // Check if the sheet has headers, if not, add them
    try {
      const response = await sheets.spreadsheets.values.get({
        spreadsheetId,
        range: 'Sheet1!A1:F1',
      })

      if (!response.data.values || response.data.values.length === 0) {
        // Add headers if sheet is empty
        await sheets.spreadsheets.values.update({
          spreadsheetId,
          range: 'Sheet1!A1:F1',
          valueInputOption: 'RAW',
          requestBody: {
            values: [['Timestamp', 'Name', 'Email', 'Phone', 'Company', 'Message']],
          },
        })
      }
    } catch (error) {
      console.error('Error checking headers:', error)
    }

    // Append the lead data to the sheet
    await sheets.spreadsheets.values.append({
      spreadsheetId,
      range: 'Sheet1!A:F',
      valueInputOption: 'RAW',
      requestBody: {
        values: [row],
      },
    })

    return NextResponse.json(
      {
        success: true,
        message: 'Lead submitted successfully'
      },
      { status: 200 }
    )

  } catch (error: any) {
    console.error('Error submitting lead:', error)
    return NextResponse.json(
      {
        error: 'Failed to submit lead',
        details: error.message
      },
      { status: 500 }
    )
  }
}
