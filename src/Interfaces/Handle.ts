export interface Handle {
	type: string
	legend: string
	titanId: number
	userNumber: HandleUserNumber
	icon?: string | null
	active?: boolean
}

export interface HandleUserNumber {
	hashCode: string
	userNumbers: number[]
}
