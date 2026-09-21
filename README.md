# Home Improvement Hub

Build a modern, simple and easy-to-use CRM and job management system specifically for a small, family-run double glazing and home improvement company.

The goal is to replace spreadsheets with one central system for managing customers, enquiries, appointments, quotes, follow-ups and jobs.

The application should be designed for non-technical users. Keep the interface clean, simple and practical. Avoid unnecessary enterprise-level complexity.

1. User Roles

Create two basic roles:

Admin

Full access to all customers, enquiries, appointments, quotes, jobs and reports

Manage users

Configure company settings

Staff

View and manage assigned customers, enquiries, appointments, quotes and jobs

Cannot manage system settings or users

2. Dashboard

Create a simple dashboard showing:

New enquiries

Enquiries requiring follow-up

Upcoming appointments

Quotes awaiting customer response

Quotes accepted

Quotes lost

Active jobs

Jobs completed

Total quote value

Conversion rate

Add quick-action buttons:

New Enquiry

New Customer

New Appointment

New Quote

New Job

Include a "Today's Activity" section showing appointments and follow-ups due today.

3. Customer Management

Create a customer database.

Customer fields:

Customer ID

First Name

Last Name

Company Name (optional)

Phone

Mobile

Email

Address

Postcode

Property Type

Notes

Customer Status

Lead Source

Assigned Staff

Created Date

Customer statuses:

New

Active

Quoted

Customer

Completed

Lost

Each customer should have a profile page containing:

Customer Overview

Contact details

Property information

Current status

Assigned staff member

Activity Timeline

Show all interactions chronologically:

Enquiries

Calls

Notes

Appointments

Quotes

Follow-ups

Jobs

Related Records

Quotes

Appointments

Jobs

Add buttons:

Call

Email

Add Note

Create Appointment

Create Quote

Create Job

4. Enquiry / Lead Management

Create an enquiry management section.

Fields:

Enquiry ID

Customer

Date received

Enquiry source

Product/service required

Description

Estimated value

Status

Assigned staff member

Next follow-up date

Notes

Lead sources:

Website

Phone

Email

Facebook

Google

Referral

Existing Customer

Other

Enquiry statuses:

New

Contacted

Appointment Booked

Survey Completed

Quote Sent

Follow-up

Won

Lost

Create a Kanban board where enquiries can be moved between stages.

5. Products / Services

Create a basic product catalogue for common double-glazing services:

uPVC Windows

Aluminium Windows

Composite Doors

uPVC Doors

Aluminium Doors

Bi-fold Doors

Sliding Doors

French Doors

Conservatories

Roof Lanterns

Glass Replacement

Repairs

Other

Allow admins to add/edit products.

Each product should have:

Name

Category

Description

Base Price

Active/Inactive

6. Appointments

Create an appointment calendar.

Appointment types:

Initial Consultation

Site Visit

Measurement

Survey

Installation

Follow-up

Other

Appointment fields:

Customer

Date

Start Time

End Time

Appointment Type

Assigned Staff

Address

Notes

Status

Appointment statuses:

Scheduled

Confirmed

Completed

Cancelled

Rescheduled

No Show

Provide both:

Calendar view

List view

Allow users to click an appointment to see the customer and job information.

7. Quotes

Create a quotation management system.

Users should be able to create a professional quote for a customer.

Quote fields:

Quote Number

Customer

Quote Date

Valid Until

Salesperson

Property Address

Line Items

Quantity

Unit Price

Discount

VAT

Subtotal

Total

Notes

Terms & Conditions

Allow multiple products/services to be added to a quote.

Automatically calculate:

Subtotal
Discount
VAT
Grand Total

Quote statuses:

Draft

Sent

Viewed

Follow-up Required

Accepted

Rejected

Expired

Add buttons:

Save Draft

Generate PDF

Send Quote

Mark as Accepted

Mark as Rejected

Schedule Follow-up

Create a professional, printable PDF quote layout.

8. Follow-up Management

This is an important part of the CRM.

Create a follow-up task system.

Fields:

Customer

Related Quote

Follow-up date

Follow-up type

Assigned staff

Notes

Status

Follow-up types:

Phone Call

Email

WhatsApp

Site Visit

Quote Follow-up

General

Statuses:

Pending

Completed

Rescheduled

Show overdue follow-ups prominently on the dashboard.

Add reminders for follow-ups due today and overdue follow-ups.

9. Jobs / Installation Management

Once a quote is accepted, allow the user to convert it into a job.

Job fields:

Job Number

Customer

Quote

Property Address

Products

Installation Date

Assigned Installer

Job Status

Notes

Total Value

Job statuses:

Awaiting Scheduling

Scheduled

Materials Ordered

Ready for Installation

Installation In Progress

Completed

Cancelled

Create a simple job Kanban board.

10. Job Details

Each job should have:

Customer information

Installation address

Products ordered

Quote information

Appointment information

Installation date

Installer

Notes

Job status

Activity history

Allow staff to add internal notes and upload documents/photos.

11. Search and Filters

Add global search functionality.

Users should be able to search by:

Customer name

Phone number

Email

Address

Postcode

Quote number

Job number

Add filters for:

Status

Assigned staff

Date

Lead source

Quote status

Job status

12. Notifications / Reminders

Create a notification centre.

Show:

Follow-ups due today

Overdue follow-ups

Upcoming appointments

Quotes requiring follow-up

Upcoming installations

Recently received enquiries

Use clear visual indicators for overdue tasks.

13. Reports

Create a simple reporting section.

Reports should include:

Enquiries by source

Enquiries by status

Quotes sent

Quotes accepted

Quotes rejected

Quote conversion rate

Total quoted value

Total accepted value

Jobs completed

Revenue by month

Salesperson performance

Include simple charts and date filters.

14. Navigation

Use a clean sidebar navigation:

Dashboard
Customers
Enquiries
Appointments
Quotes
Follow-ups
Jobs
Products
Reports
Settings

Make the sidebar collapsible.

15. UI/UX Design

The application should look like a modern SaaS CRM.

Design principles:

Clean

Professional

Minimal

Responsive

Easy for non-technical users

Large readable typography

Clear buttons

Simple forms

Useful empty states

Confirmation messages after actions

Use cards, tables, badges, tabs and Kanban boards where appropriate.

Avoid clutter.

The application must work well on:

Desktop

Tablet

Mobile

16. Database

Use Supabase for authentication and database.

Create proper relational tables for:

users

customers

enquiries

products

appointments

quotes

quote_items

follow_ups

jobs

job_items

notes

notifications

activity_logs

Use proper foreign-key relationships.

Add created_at and updated_at fields where appropriate.

Implement Row Level Security so users can only access data according to their role.

17. Authentication

Create:

Login

Logout

Forgot Password

User Profile

Use Supabase authentication.

18. Sample Data

Populate the application with realistic demo data for a double-glazing company.

Create:

15 sample customers

10 enquiries

10 appointments

8 quotes

6 follow-ups

5 jobs

10 products

Use realistic UK addresses and postcodes.

19. Important Workflow

The core workflow should be:

New Enquiry
→ Create Customer
→ Contact Customer
→ Book Site Visit
→ Complete Survey
→ Create Quote
→ Send Quote
→ Schedule Follow-up
→ Quote Accepted
→ Convert Quote to Job
→ Schedule Installation
→ Complete Installation
→ Mark Job Completed

Make this workflow very easy to follow from the customer profile.

20. Technical Requirements

Use:

React

TypeScript

Tailwind CSS

Supabase

Modern component architecture

Responsive design

Create reusable components for:

Tables

Forms

Modals

Status badges

Cards

Charts

Kanban boards

Date pickers

Use proper validation for forms.

Include loading states, error states and success notifications.

Do not create fake buttons or placeholder functionality. Core features should actually work with the Supabase database.

21. MVP Priority

Prioritize these features first:

Customer management

Enquiry management

Appointment management

Quote management

Follow-up reminders

Job management

Dashboard

Search and filters

Keep advanced features such as complex accounting, inventory management, payroll and advanced marketing automation outside the MVP.

The final result should feel like a practical CRM that a small family-run double-glazing company could start using immediately, without needing extensive training.

This project was built with [Lovable](https://lovable.dev).

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/713f5561-149d-44a2-a71e-ede1e2ab3fb3).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```
