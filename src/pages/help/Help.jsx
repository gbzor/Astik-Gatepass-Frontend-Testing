import { useEffect } from 'react'
import { useLocation } from 'react-router'
import './Help.css'

const STEPS = [
  {
    title: 'Create your account',
    text: 'Use your school email. Faculty accounts must also be confirmed by an admin before they can apply.',
  },
  {
    title: 'Apply for a car sticker',
    text: 'Enter your vehicle details and upload 4 documents. Have the files ready before you start.',
  },
  {
    title: 'Wait for the review',
    text: 'The Security Office checks your application. You get an email once it’s reviewed.',
  },
  {
    title: 'Claim your sticker',
    text: 'Bring your school ID to the Security Office. The guard scans the sticker’s QR code at the gate.',
  },
]

// `id` makes a question linkable: /help#documents opens it.
const TOPICS = [
  {
    title: 'Documents and uploads',
    questions: [
      {
        id: 'documents',
        question: 'Which 4 documents do I need?',
        answer: (
          <ul>
            <li>
              <strong>Driver’s License:</strong> your own license, with the name and number readable.
            </li>
            <li>
              <strong>Official Receipt (OR):</strong> the LTO receipt for your vehicle’s registration
              payment.
            </li>
            <li>
              <strong>School ID:</strong> your Ateneo de Naga student or employee ID.
            </li>
            <li>
              <strong>Certificate of Registration (COR):</strong> the LTO certificate for your vehicle,
              often called the CR. This is not your enrollment form.
            </li>
          </ul>
        ),
      },
      {
        id: 'files',
        question: 'Why is my file not accepted?',
        answer: (
          <>
            <p>Each file must be a PDF, JPG or PNG, and at most 4 MB.</p>
            <ul>
              <li>
                <strong>Too large:</strong> take the photo again at a lower quality, or upload a
                screenshot of it.
              </li>
              <li>
                <strong>Wrong type:</strong> some phones save photos as HEIC. Save or export the photo as
                JPG first. Renaming the file does not change its type.
              </li>
            </ul>
          </>
        ),
      },
      {
        id: 'failed-upload',
        question: 'An upload failed. Do I need to start over?',
        answer: (
          <p>
            No. If you saw a reference number, your application was saved. Open Application Status and
            upload the missing document there.
          </p>
        ),
      },
      {
        id: 'replace',
        question: 'Can I replace a document I already sent?',
        answer: (
          <p>
            Yes, while your application is pending. On Application Status, choose Replace next to the
            document.
          </p>
        ),
      },
    ],
  },
  {
    title: 'Your application and sticker',
    questions: [
      {
        id: 'status',
        question: 'How do I know if I was approved?',
        answer: (
          <p>
            You get an email once your application is reviewed. You can also check Application Status at
            any time. It can’t be approved until all 4 documents are uploaded.
          </p>
        ),
      },
      {
        id: 'rejected',
        question: 'My application was not approved. What now?',
        answer: (
          <p>
            Application Status shows the reason. Fix the problem, then choose Apply again and enter the
            same plate number.
          </p>
        ),
      },
      {
        id: 'entry-days',
        question: 'Which days can I enter campus?',
        answer: (
          <p>
            Look for “Sticker restriction” on Application Status. It shows your allowed days, or “Every
            day” if there is no limit.
          </p>
        ),
      },
      {
        id: 'renew',
        question: 'When does my sticker expire?',
        answer: (
          <p>
            Application Status shows the date, and you get a reminder before it. Once the sticker expires,
            apply again to renew it.
          </p>
        ),
      },
    ],
  },
  {
    title: 'Your account',
    questions: [
      {
        id: 'sign-in',
        question: 'I can’t sign in or I forgot my password.',
        answer: (
          <p>
            Check that you are using your school email and that Caps Lock is off. You can’t reset your
            password online yet, so ask the Security Office for help.
          </p>
        ),
      },
      {
        id: 'faculty',
        question: 'Why can’t I apply with my faculty account?',
        answer: (
          <p>
            An admin must confirm your faculty role first. If you have been waiting, ask the HR Office
            about it.
          </p>
        ),
      },
      {
        id: 'details',
        question: 'How do I change my details?',
        answer: (
          <p>
            Open My Profile to change your name, mobile number or license number. Your email, ID and role
            can’t be changed there.
          </p>
        ),
      },
    ],
  },
]

export default function Help() {
  const linkedId = useLocation().hash.slice(1)

  // The browser looks for the #question before React has drawn it, so scroll to it here.
  useEffect(() => {
    if (linkedId) document.getElementById(linkedId)?.scrollIntoView()
  }, [linkedId])

  return (
    <>
      <header className="page-header">
        <h1>Help</h1>
        <p>How car stickers work, common questions, and who to ask.</p>
      </header>

      <div className="help-stack">
        <section className="help-card">
          <h2>How it works</h2>
          <ol className="help-steps">
            {STEPS.map(({ title, text }) => (
              <li key={title}>
                <strong>{title}</strong>
                <p>{text}</p>
              </li>
            ))}
          </ol>
        </section>

        {TOPICS.map(({ title, questions }) => (
          <section className="help-card" key={title}>
            <h2>{title}</h2>
            {questions.map(({ id, question, answer }) => (
              <details key={id} id={id} open={id === linkedId}>
                <summary>{question}</summary>
                <div className="help-answer">{answer}</div>
              </details>
            ))}
          </section>
        ))}

        <section className="help-card help-contact" id="contact">
          <h2>Still stuck?</h2>
          <p>
            <strong>Security Office:</strong> applications, stickers, parking and sign-in problems. Bring
            your school ID and the reference number from Application Status.
          </p>
          <p>
            <strong>HR Office:</strong> faculty role confirmation. Bring your employee ID.
          </p>
        </section>
      </div>
    </>
  )
}
