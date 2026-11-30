// The reading settings panel on post pages. Each choice is a data attribute on <html> that style.css
// reads, such as data-width="wide". Choices are saved in this browser, so the next post opens the same way.
// A default choice (the one marked `checked` in template.html) removes its attribute instead.
const root = document.documentElement
const form = document.getElementById('reader')

function save() {
  const settings = {}
  for (const { name } of form.querySelectorAll('fieldset input:checked')) {
    if (root.dataset[name]) settings[name] = root.dataset[name]
  }
  try {
    localStorage.setItem('reader', JSON.stringify(settings))
  } catch {}
}

// Show the saved choices as selected.
for (const input of form.querySelectorAll('input')) {
  if (root.dataset[input.name]) input.checked = root.dataset[input.name] === input.value
}

form.addEventListener('change', ({ target }) => {
  if (target.defaultChecked) delete root.dataset[target.name]
  else root.dataset[target.name] = target.value
  save()
})

// A reset button puts every input back to its default; this clears the page to match.
form.addEventListener('reset', () => {
  for (const { name } of form.querySelectorAll('fieldset input:checked')) delete root.dataset[name]
  save()
})
