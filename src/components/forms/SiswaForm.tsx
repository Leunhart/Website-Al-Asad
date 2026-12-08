'use client'

import { useState, useEffect } from 'react'
import { getAcademies } from '../../actions/academies'

interface SiswaFormProps {
  isOpen: boolean
  onClose: () => void
  onSubmit: (data: SiswaData) => Promise<void> | void
  initialData?: SiswaData
}

interface SiswaData {
  full_name: string
  gender: 'pria' | 'wanita'
  date_of_birth: string
  level: string
  asal_sekolah: string
  achivements: string
  address: string
  status: 'active' | 'inactive'
  id_academies: number
}

interface Academy {
  id_academies: number
  name: string
}

const SiswaForm = ({ isOpen, onClose, onSubmit, initialData }: SiswaFormProps) => {
  // 1. Inisialisasi state dengan nilai default kosong
  const [formData, setFormData] = useState<SiswaData>({
    full_name: '',
    gender: 'pria',
    date_of_birth: '',
    level: '',
    asal_sekolah: '',
    achivements: '',
    address: '',
    status: 'active',
    id_academies: 1
  })

  const [academies, setAcademies] = useState<Academy[]>([])

  // Load academies data
  useEffect(() => {
    const loadAcademies = async () => {
      try {
        const academyData = await getAcademies()
        setAcademies(academyData)
      } catch (error) {
        console.error('Error loading academies:', error)
      }
    }
    loadAcademies()
  }, [])

  // --- PERBAIKAN UTAMA DI SINI ---
  // Gunakan useEffect untuk mendeteksi perubahan initialData saat tombol edit diklik
  useEffect(() => {
    if (isOpen) {
      if (initialData) {
        // Helper untuk format tanggal dari ISO string (jika dari DB) ke YYYY-MM-DD
        const formatDate = (dateString: string) => {
          if (!dateString) return '';
          // Ambil bagian tanggal saja jika formatnya "2023-01-01T00:00:00.000Z"
          return dateString.split('T')[0];
        };

        // Mode Edit: Isi form dengan data
        setFormData({
          full_name: initialData.full_name || '',
          gender: initialData.gender || 'pria',
          date_of_birth: formatDate(initialData.date_of_birth),
          level: initialData.level || '',
          asal_sekolah: initialData.asal_sekolah || '',
          achivements: initialData.achivements || '',
          address: initialData.address || '',
          status: initialData.status || 'active',
          id_academies: initialData.id_academies || 1
        })
      } else {
        // Mode Tambah: Reset form ke default
        setFormData({
          full_name: '',
          gender: 'pria',
          date_of_birth: '',
          level: '',
          asal_sekolah: '',
          achivements: '',
          address: '',
          status: 'active',
          id_academies: 1
        })
      }
    }
  }, [initialData, isOpen])
  // -------------------------------

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      await onSubmit(formData)
      // Reset manual dihapus karena sudah ditangani useEffect
      onClose()
    } catch (error) {
      console.error('Form submission error:', error)
    }
  }

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target
    setFormData(prev => ({
      ...prev,
      [name]: name === 'id_academies' ? parseInt(value) : value
    }))
  }

  return (
    <div className={`fixed inset-0 backdrop-blur-sm flex items-center justify-center z-50 ${isOpen ? '' : 'hidden'}`}>
      <div className="bg-white rounded-lg shadow-xl max-w-md w-full mx-4 max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between p-6 border-b border-gray-200">
          <h2 className="text-xl font-semibold text-red-900">
            {initialData ? 'Edit Siswa' : 'Tambah Siswa Baru'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600 text-2xl"
          >
            ×
          </button>
        </div>
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Nama Lengkap
            </label>
            <input
              type="text"
              name="full_name"
              value={formData.full_name}
              onChange={handleChange}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-red-500"
              required
              placeholder="Masukkan nama lengkap siswa"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Jenis Kelamin
            </label>
            <select
              name="gender"
              value={formData.gender}
              onChange={handleChange}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-red-500"
            >
              <option value="pria">Laki-laki</option>
              <option value="wanita">Perempuan</option>
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Tanggal Lahir
            </label>
            <input
              type="date"
              name="date_of_birth"
              value={formData.date_of_birth}
              onChange={handleChange}
              required
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-red-500"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Kategori
            </label>
            <select
              name="level"
              value={formData.level}
              onChange={handleChange}
              required
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-red-500"
            >
              <option value="">Pilih Kategori</option>
              <option value="SD">Sekolah Dasar (SD)</option>
              <option value="SMP">Sekolah Menengah Pertama (SMP)</option>
              <option value="SMA">Sekolah Menengah Atas (SMA)</option>
              <option value="Umum">Umum</option>
              {formData.level && !['SD', 'SMP', 'SMA', 'Umum'].includes(formData.level) && (
                <option value={formData.level}>{formData.level}</option>
              )}
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Asal Sekolah
            </label>
            <input
              type="text"
              name="asal_sekolah"
              value={formData.asal_sekolah}
              onChange={handleChange}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-red-500"
              placeholder="Masukkan asal sekolah"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Akademi
            </label>
            <select
              name="id_academies"
              value={formData.id_academies}
              onChange={handleChange}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-red-500"
              required
            >
              <option value="">Pilih Akademi</option>
              {academies.map((academy) => (
                <option key={academy.id_academies} value={academy.id_academies}>
                  {academy.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Alamat
            </label>
            <textarea
              name="address"
              value={formData.address}
              onChange={handleChange}
              rows={2}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-red-500"
              placeholder="Masukkan alamat lengkap"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Prestasi/Capaian (Opsional)
            </label>
            <textarea
              name="achivements"
              value={formData.achivements}
              onChange={handleChange}
              rows={2}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-red-500"
              placeholder="Masukkan prestasi atau capaian siswa"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Status
            </label>
            <select
              name="status"
              value={formData.status}
              onChange={handleChange}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-red-500"
            >
              <option value="active">Aktif</option>
              <option value="inactive">Tidak Aktif</option>
            </select>
          </div>

          <div className="flex gap-3 pt-4">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 px-4 py-2 text-gray-700 bg-gray-100 rounded-lg hover:bg-gray-200 transition"
            >
              Batal
            </button>
            <button
              type="submit"
              className="flex-1 px-4 py-2 text-white bg-red-900 rounded-lg hover:bg-red-800 transition"
            >
              {initialData ? 'Update' : 'Tambah'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

export default SiswaForm