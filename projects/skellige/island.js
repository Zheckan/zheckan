const screen = document.querySelector('#island')
const switches = [...screen.querySelectorAll('input')]
const island = screen.querySelector('output')
const activities = ['IC   12 min', 'Rest   0:45', 'Pizza   8 min']
function render() {
  const active = activities.filter((_, i) => switches[i].checked)
  const primary = document.createElement('span')
  primary.textContent = active[0] ?? ' '
  island.replaceChildren(primary)
  if (active.length > 1) {
    const secondary = document.createElement('span')
    secondary.textContent = active[1].startsWith('Rest') ? '45″' : '8′'
    secondary.title = active[1]
    island.append(secondary)
  }
}
screen.onchange = render
render()
