// The extra fields of each role, used by Register and My Profile.
// The options must match the backend exactly.
export const ROLE_FIELDS = {
  student: [
    {
      name: 'program',
      label: 'Program',
      placeholder: 'Select program',
      options: ['BSIT'],
    },
    {
      name: 'yearLevel',
      label: 'Year level',
      placeholder: 'Select year',
      options: ['1st Year', '2nd Year', '3rd Year', '4th Year'],
    },
  ],
  faculty: [
    {
      name: 'department',
      label: 'Department',
      placeholder: 'Select department',
      options: ['College of Computer Studies'],
    },
    {
      name: 'position',
      label: 'Position',
      placeholder: 'Select position',
      options: ['Instructor', 'Assistant Professor', 'Associate Professor', 'Professor'],
    },
  ],
}
