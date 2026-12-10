import type { ReactNode } from 'react'
import { CarFront, Plus, Search } from 'lucide-react'
import { matches } from '../model'
import type { Vehicle } from '../model'

export function FleetPage({ vehicles, vehicleSearch, setVehicleSearch, onCreate, onViewCalendar, loadState }: {
  loadState: ReactNode
  vehicles: Vehicle[]
  vehicleSearch: string
  setVehicleSearch: (query: string) => void
  onCreate: () => void
  onViewCalendar: (vehicleId: string) => void
}) {
  const filteredVehicles = vehicles.filter(vehicle => matches(vehicleSearch, vehicle.name, vehicle.plate))
  return <>
    <div className="page-head">
      <div>
        <h1>Danh sách xe</h1>
        <p>Phương tiện do Phòng HCTH - Hà Nội quản lý.</p>
      </div>
      <div className="page-actions">
        <button className="button primary" onClick={onCreate}><Plus size={19} /> Đặt xe</button>
      </div>
    </div>
    {loadState || <section className="panel list-panel">
      <div className="list-toolbar"><label className="search"><Search size={17} /><input aria-label="Tìm phương tiện" placeholder="Tìm tên xe, biển số" value={vehicleSearch} onChange={event => setVehicleSearch(event.target.value)} /></label></div>
      <div className="fleet-cards">
        {filteredVehicles.map(vehicle => <article className="fleet-card" key={vehicle.id}>
          <span className="vehicle-icon"><CarFront size={20} /></span><h2>{vehicle.name}</h2><p>{vehicle.plate} · {vehicle.kind}</p>
          <button className="button" onClick={() => onViewCalendar(vehicle.id)}>Xem lịch xe</button>
        </article>)}
      </div>
      {!filteredVehicles.length && <div className="calendar-empty"><CarFront size={25} />Không tìm thấy xe.</div>}
    </section>}
  </>
}
