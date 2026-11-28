import SwiftUI

@main
struct EmbeddedApp: App {
    var body: some Scene {
        WindowGroup {
            MapView()
                .ignoresSafeArea()
                .background(Color(red: 0.02, green: 0.024, blue: 0.05))
        }
    }
}

struct MapView: UIViewControllerRepresentable {
    func makeUIViewController(context: Context) -> MapViewController { MapViewController() }
    func updateUIViewController(_ controller: MapViewController, context: Context) {}
}
